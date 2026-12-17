import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { and, asc, count, eq } from "drizzle-orm";
import { unionAll } from "drizzle-orm/sqlite-core";
import { counselingActions } from "./counseling/actions";
import { dailyActions } from "./daily/actions";
import { COMPANION_KINDS } from "./record-companion";
import { companionKindField, shopDetailsField, shopDetailsSchema } from "./record-companion-validation";
import { INSPIRATIONS } from "./record-inspiration";
import { otomoActions } from "./otomo-settings";
import * as schema from "./schema";
import { TEST_PRESET_IDS } from "./test-data/presets";
import { initializeTestSamples, readTestPreset, restoreTestSamples } from "./test-data/seed";
import { supportActions } from "./support/actions";
import { findRecord, recordImpact, undoHoldRecord, verifyImpact } from "./support/holds";
import { parseDate, removeRecord, writeRecord } from "./support/records";
import type { SupportDatabase } from "./support/database";
import { otomoId } from "./support/types";
import { saveWeight } from "./weights";

const datasetEnum = z.enum(["prod", "test"]);
const testPresetEnum = z.enum(TEST_PRESET_IDS);
const inspirationEnum = z.enum(INSPIRATIONS);

const rank = z.number().int().min(1).max(5).nullable().optional();
const recordFields = {
  dataset: datasetEnum,
  occurredAt: z.string().min(1),
  method: z.string().trim().max(40).nullable().optional(),
  inspiration: inspirationEnum.nullable().optional(),
  otomoId: otomoId.nullable().optional(),
  partner: z.enum(["self", "partner"]).nullable().optional(),
  companionKind: companionKindField,
  shopDetails: shopDetailsField,
  amount: rank,
  pleasure: rank,
  memo: z.string().trim().max(200).nullable().optional(),
  weightKg: z.number().min(20).max(300).nullable().optional(),
  weightDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  holdToken: z.string().optional(),
};

const recordOut = z.object({
  id: z.number(),
  occurredAt: z.string(),
  method: z.string().nullable(),
  inspiration: inspirationEnum.nullable(),
  otomoId: otomoId.nullable().optional(),
  otomoLabel: z.string().max(40).nullable().optional(),
  partner: z.enum(["self", "partner"]).nullable(),
  companionKind: z.enum(COMPANION_KINDS).nullable(),
  shopDetails: shopDetailsSchema.nullable(),
  amount: z.number().nullable(),
  pleasure: z.number().nullable(),
  memo: z.string().nullable(),
  measurement: z.object({
    totalMs: z.number(),
    cooldownMs: z.number(),
  }).optional(),
});

type RecordRow = typeof schema.records.$inferSelect;
const toOut = (r: RecordRow): z.infer<typeof recordOut> => ({
  id: r.id,
  occurredAt: r.occurredAt.toISOString(),
  method: r.method,
  inspiration: r.inspiration,
  otomoId: r.otomoId,
  otomoLabel: r.otomoLabel,
  partner: r.partner,
  companionKind: r.companionKind,
  shopDetails: r.shopDetails,
  amount: r.amount,
  pleasure: r.pleasure,
  memo: r.memo,
});

const urgeOut = z.object({
  id: z.number(),
  occurredAt: z.string(),
  level: z.number(),
  memo: z.string().nullable(),
});
type UrgeRow = typeof schema.urges.$inferSelect;
const urgeToOut = (u: UrgeRow): z.infer<typeof urgeOut> => ({
  id: u.id,
  occurredAt: u.occurredAt.toISOString(),
  level: u.level,
  memo: u.memo,
});

async function hasOtherProdData(db: SupportDatabase) {
  const sources = unionAll(
    db.select({ dataset: schema.urges.dataset }).from(schema.urges).where(eq(schema.urges.dataset, "prod")),
    db.select({ dataset: schema.weights.dataset }).from(schema.weights).where(eq(schema.weights.dataset, "prod")),
    db.select({ dataset: schema.counselingEntries.dataset }).from(schema.counselingEntries).where(eq(schema.counselingEntries.dataset, "prod")),
    db.select({ dataset: schema.dailyCheckIns.dataset }).from(schema.dailyCheckIns).where(and(
      eq(schema.dailyCheckIns.dataset, "prod"), eq(schema.dailyCheckIns.status, "saved"),
    )),
    db.select({ dataset: schema.supportHolds.dataset }).from(schema.supportHolds).where(eq(schema.supportHolds.dataset, "prod")),
    db.select({ dataset: schema.supportSessions.dataset }).from(schema.supportSessions).where(eq(schema.supportSessions.dataset, "prod")),
    db.select({ dataset: schema.supportPlans.dataset }).from(schema.supportPlans).where(eq(schema.supportPlans.dataset, "prod")),
    db.select({ dataset: schema.otomoSettings.dataset }).from(schema.otomoSettings).where(eq(schema.otomoSettings.dataset, "prod")),
  ).as("prod_data");
  const [row] = await db.select({ dataset: sources.dataset }).from(sources).limit(1);
  return row != null;
}

export const Actions = {
  ...counselingActions,
  ...dailyActions,
  ...supportActions,
  ...otomoActions,

  listAll: defineAction({
    description: "指定したデータ区分（prod=本番 / test=検証）のととのい記録・ほてほて記録・体重記録を取得します。",
    request: z.object({ dataset: datasetEnum }),
    response: z.object({
      records: z.array(recordOut),
      urges: z.array(urgeOut),
      weights: z.array(z.object({ date: z.string(), kg: z.number() })),
      counts: z.object({ prod: z.number(), test: z.number() }),
      hasProdData: z.boolean(),
      testPreset: testPresetEnum,
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.records)
        .where(eq(schema.records.dataset, args.dataset))
        .orderBy(asc(schema.records.occurredAt));
      const us = await db
        .select()
        .from(schema.urges)
        .where(eq(schema.urges.dataset, args.dataset))
        .orderBy(asc(schema.urges.occurredAt));
      const ws = await db
        .select()
        .from(schema.weights)
        .where(eq(schema.weights.dataset, args.dataset))
        .orderBy(asc(schema.weights.date));
      const counts = { prod: 0, test: 0 };
      const recordCounts = await db.select({ dataset: schema.records.dataset, total: count() })
        .from(schema.records).groupBy(schema.records.dataset);
      for (const { dataset, total } of recordCounts) counts[dataset] = total;
      const hasProdData = counts.prod > 0 || await hasOtherProdData(db);
      const linked = await db.select({
        recordId: schema.supportSessions.recordId,
        startedAt: schema.supportSessions.startedAt,
        stoppedAt: schema.supportSessions.stoppedAt,
        cooldownMs: schema.supportSessions.cooldownMs,
      }).from(schema.supportSessions).where(and(
        eq(schema.supportSessions.dataset, args.dataset), eq(schema.supportSessions.state, "saved"),
      ));
      const measurements = new Map(linked.flatMap((item) => item.recordId != null && item.stoppedAt != null
        ? [[item.recordId, { totalMs: item.stoppedAt - item.startedAt, cooldownMs: item.cooldownMs }] as const]
        : []));
      return {
        records: rows.map((row) => {
          const measurement = measurements.get(row.id);
          return measurement ? { ...toOut(row), measurement } : toOut(row);
        }),
        urges: us.map(urgeToOut),
        weights: ws.map((w) => ({ date: w.date, kg: w.kg })),
        counts,
        hasProdData,
        testPreset: await readTestPreset(db),
      };
    },
  }),

  seedTestData: defineAction({
    description: "検証データにサンプル記録を一度だけ投入します（投入済みなら何もしません）。",
    request: z.object({}),
    response: z.object({ seeded: z.boolean() }),
    async handler(ctx) {
      const seeded = await initializeTestSamples(ctx.db<typeof schema>());
      if (seeded) ctx.invalidateQueries();
      return { seeded };
    },
  }),

  resetTestData: defineAction({
    description: "検証データを選択したシナリオの初期状態に戻します。",
    request: z.object({ preset: testPresetEnum.optional() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, { preset = "standard" }) {
      const db = ctx.db<typeof schema>();
      await db.transaction(async (tx) => {
        await tx.delete(schema.counselingEntries).where(eq(schema.counselingEntries.dataset, "test"));
        await tx.delete(schema.dailyCheckIns).where(eq(schema.dailyCheckIns.dataset, "test"));
        await tx.delete(schema.supportSessions).where(eq(schema.supportSessions.dataset, "test"));
        await tx.delete(schema.supportPlans).where(eq(schema.supportPlans.dataset, "test"));
        await tx.delete(schema.records).where(eq(schema.records.dataset, "test"));
        await tx.delete(schema.supportHolds).where(eq(schema.supportHolds.dataset, "test"));
        await tx.delete(schema.urges).where(eq(schema.urges.dataset, "test"));
        await tx.delete(schema.weights).where(eq(schema.weights.dataset, "test"));
        await tx.delete(schema.otomoSettings).where(eq(schema.otomoSettings.dataset, "test"));
        await restoreTestSamples(tx, preset);
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  previewRecordImpact: defineAction({
    description: "追加・編集・削除が、おあずけ期間に与える影響を確認します。",
    request: z.object({
      dataset: datasetEnum, id: z.number().int().positive().optional(), occurredAt: z.string().nullable(),
    }),
    response: z.object({
      message: z.string().nullable(), token: z.string().nullable(), blocked: z.boolean(),
      kind: z.enum(["current", "achieved", "previous"]).nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const before = args.id == null ? undefined : await findRecord(db, args.dataset, args.id);
      const at = args.occurredAt == null ? null : parseDate(args.occurredAt).getTime();
      const { message, token, blocked, kind } = await recordImpact(db, args.dataset, at, before, Date.now());
      return { message, token, blocked, kind };
    },
  }),

  addRecord: defineAction({
    description: "指定したデータ区分にととのい記録を1件追加します（日時必須、方法・量・気持ちよさ・体重などは任意）。",
    request: z.object({ ...recordFields, requestKey: z.string().uuid().optional() }),
    response: z.object({ record: recordOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const { record } = await db.transaction(async (tx) => {
        const result = await writeRecord(tx, args, Date.now());
        if (result.created) await saveWeight(tx, args.dataset, args.weightDate, args.weightKg);
        return result;
      });
      ctx.invalidateQueries();
      return { record: toOut(record) };
    },
  }),

  stampRecord: defineAction({
    description: "今の時刻を1タップで記録し、進行中のおあずけがあれば終了します。",
    request: z.object({ dataset: datasetEnum, requestKey: z.string().uuid() }),
    response: z.object({ record: recordOut, endedHold: z.boolean() }),
    async handler(ctx, args) {
      const { record, endedHold } = await ctx.db<typeof schema>().transaction(async (tx) => {
        const now = Date.now();
        return writeRecord(tx, { ...args, occurredAt: new Date(now).toISOString(), partner: "self", home: true }, now);
      });
      ctx.invalidateQueries();
      return { record: toOut(record), endedHold };
    },
  }),

  updateRecord: defineAction({
    description: "指定したデータ区分の既存のととのい記録を更新します。",
    request: z.object({ id: z.number().int().positive(), ...recordFields }),
    response: z.object({ record: recordOut }),
    async handler(ctx, args) {
      const { record } = await ctx.db<typeof schema>().transaction(async (tx) => {
        const result = await writeRecord(tx, args, Date.now());
        await saveWeight(tx, args.dataset, args.weightDate, args.weightKg);
        return result;
      });
      ctx.invalidateQueries();
      return { record: toOut(record) };
    },
  }),

  deleteRecord: defineAction({
    description: "指定したデータ区分のととのい記録を1件削除します。",
    request: z.object({ id: z.number().int().positive(), dataset: datasetEnum, holdToken: z.string().optional() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await ctx.db<typeof schema>().transaction(async (tx) => {
        const record = await findRecord(tx, args.dataset, args.id);
        if (!record) return;
        const impact = await recordImpact(tx, args.dataset, null, record, Date.now());
        verifyImpact(impact, args.holdToken);
        await removeRecord(tx, record);
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  undoStamp: defineAction({
    description: "直前のホーム打刻と、その打刻が終了させたおあずけを取り消します。",
    request: z.object({ id: z.number().int().positive(), dataset: datasetEnum }),
    response: z.object({ ok: z.boolean(), restoredDeadline: z.number().nullable() }),
    async handler(ctx, args) {
      const restoredDeadline = await ctx.db<typeof schema>().transaction(async (tx) => {
        const record = await findRecord(tx, args.dataset, args.id);
        if (!record) return null;
        const restored = await undoHoldRecord(tx, record, Date.now());
        await removeRecord(tx, record);
        return restored;
      });
      ctx.invalidateQueries();
      return { ok: true, restoredDeadline };
    },
  }),

  setWeight: defineAction({
    description: "指定したデータ区分・日の体重を記録します。kg が null の場合はその日の体重記録を削除します。",
    request: z.object({
      dataset: datasetEnum,
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      kg: z.number().min(20).max(300).nullable(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (args.kg == null) {
        await db
          .delete(schema.weights)
          .where(and(eq(schema.weights.dataset, args.dataset), eq(schema.weights.date, args.date)));
      } else {
        await saveWeight(db, args.dataset, args.date, args.kg);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addUrge: defineAction({
    description: "指定したデータ区分にほてほて記録を1件追加します（日時とほてほて度1〜5）。",
    request: z.object({
      dataset: datasetEnum,
      occurredAt: z.string().min(1),
      level: z.number().int().min(1).max(5),
      memo: z.string().trim().max(200).nullable().optional(),
    }),
    response: z.object({ urge: urgeOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [inserted] = await db
        .insert(schema.urges)
        .values({
          dataset: args.dataset,
          occurredAt: parseDate(args.occurredAt),
          level: args.level,
          memo: args.memo || null,
        })
        .returning();
      if (!inserted) throw new Error("記録の保存に失敗しました");
      ctx.invalidateQueries();
      return { urge: urgeToOut(inserted) };
    },
  }),

  updateUrge: defineAction({
    description: "指定したデータ区分の既存のほてほて記録（日時・度合い）を更新します。",
    request: z.object({
      id: z.number().int().positive(),
      dataset: datasetEnum,
      occurredAt: z.string().min(1),
      level: z.number().int().min(1).max(5),
    }),
    response: z.object({ urge: urgeOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [updated] = await db
        .update(schema.urges)
        .set({ occurredAt: parseDate(args.occurredAt), level: args.level })
        .where(and(eq(schema.urges.id, args.id), eq(schema.urges.dataset, args.dataset)))
        .returning();
      if (!updated) throw new Error("その記録は見つかりませんでした");
      ctx.invalidateQueries();
      return { urge: urgeToOut(updated) };
    },
  }),

  deleteUrge: defineAction({
    description: "指定したデータ区分のほてほて記録を1件削除します。",
    request: z.object({ id: z.number().int().positive(), dataset: datasetEnum }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.urges)
        .where(and(eq(schema.urges.id, args.id), eq(schema.urges.dataset, args.dataset)));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
