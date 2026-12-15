import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { and, asc, eq } from "drizzle-orm";
import { INSPIRATIONS } from "./record-inspiration";
import * as schema from "./schema";
import { seedTest, seedTestUrges } from "./test-data/seed";
import { saveWeight } from "./weights";

const datasetEnum = z.enum(["prod", "test"]);
const inspirationEnum = z.enum(INSPIRATIONS);

const rank = z.number().int().min(1).max(5).nullable().optional();
const recordFields = {
  dataset: datasetEnum,
  occurredAt: z.string().min(1),
  method: z.string().trim().max(40).nullable().optional(),
  inspiration: inspirationEnum.nullable().optional(),
  partner: z.enum(["self", "partner"]).nullable().optional(),
  amount: rank,
  pleasure: rank,
  memo: z.string().trim().max(200).nullable().optional(),
  weightKg: z.number().min(20).max(300).nullable().optional(),
  weightDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
};

const recordOut = z.object({
  id: z.number(),
  occurredAt: z.string(),
  method: z.string().nullable(),
  inspiration: inspirationEnum.nullable(),
  partner: z.enum(["self", "partner"]).nullable(),
  amount: z.number().nullable(),
  pleasure: z.number().nullable(),
  memo: z.string().nullable(),
});

type RecordRow = typeof schema.records.$inferSelect;
const toOut = (r: RecordRow): z.infer<typeof recordOut> => ({
  id: r.id,
  occurredAt: r.occurredAt.toISOString(),
  method: r.method,
  inspiration: r.inspiration,
  partner: r.partner,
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

function parseDate(value: string): Date {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error("日時の形式が正しくありません");
  return d;
}

function recordValues(args: {
  occurredAt: string;
  method?: RecordRow["method"];
  partner?: RecordRow["partner"];
  amount?: RecordRow["amount"];
  pleasure?: RecordRow["pleasure"];
  memo?: RecordRow["memo"];
}) {
  return {
    occurredAt: parseDate(args.occurredAt),
    method: args.method || null,
    partner: args.partner ?? null,
    amount: args.amount ?? null,
    pleasure: args.pleasure ?? null,
    memo: args.memo || null,
  };
}

export const Actions = {
  listAll: defineAction({
    description: "指定したデータ区分（prod=本番 / test=検証）のととのい記録・ほてほて記録・体重記録を取得します。",
    request: z.object({ dataset: datasetEnum }),
    response: z.object({
      records: z.array(recordOut),
      urges: z.array(urgeOut),
      weights: z.array(z.object({ date: z.string(), kg: z.number() })),
      counts: z.object({ prod: z.number(), test: z.number() }),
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
      const all = await db.select({ dataset: schema.records.dataset }).from(schema.records);
      return {
        records: rows.map(toOut),
        urges: us.map(urgeToOut),
        weights: ws.map((w) => ({ date: w.date, kg: w.kg })),
        counts: {
          prod: all.filter((r) => r.dataset === "prod").length,
          test: all.filter((r) => r.dataset === "test").length,
        },
      };
    },
  }),

  seedTestData: defineAction({
    description: "検証データにサンプル記録を一度だけ投入します（投入済みなら何もしません）。",
    request: z.object({}),
    response: z.object({ seeded: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const flag = await db.select().from(schema.meta).where(eq(schema.meta.key, "test_seeded"));
      const urgeFlag = await db.select().from(schema.meta).where(eq(schema.meta.key, "test_urges_seeded"));
      if (flag.length > 0 && urgeFlag.length > 0) return { seeded: false };
      if (flag.length === 0) {
        await seedTest(ctx);
        await db.insert(schema.meta).values({ key: "test_seeded", value: "1" });
      } else if (urgeFlag.length === 0) {
        /* 既存の検証データにも、ほてほてのサンプルだけ一度足す */
        await seedTestUrges(ctx);
      }
      if (urgeFlag.length === 0) await db.insert(schema.meta).values({ key: "test_urges_seeded", value: "1" });
      ctx.invalidateQueries();
      return { seeded: true };
    },
  }),

  resetTestData: defineAction({
    description: "検証データの記録と体重をすべて消して、サンプル記録を入れ直します。本番データには触れません。",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.records).where(eq(schema.records.dataset, "test"));
      await db.delete(schema.urges).where(eq(schema.urges.dataset, "test"));
      await db.delete(schema.weights).where(eq(schema.weights.dataset, "test"));
      await seedTest(ctx);
      const flag = await db.select().from(schema.meta).where(eq(schema.meta.key, "test_seeded"));
      if (flag.length === 0) await db.insert(schema.meta).values({ key: "test_seeded", value: "1" });
      const urgeFlag = await db.select().from(schema.meta).where(eq(schema.meta.key, "test_urges_seeded"));
      if (urgeFlag.length === 0) await db.insert(schema.meta).values({ key: "test_urges_seeded", value: "1" });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addRecord: defineAction({
    description: "指定したデータ区分にととのい記録を1件追加します（日時必須、方法・量・気持ちよさ・体重などは任意）。",
    request: z.object(recordFields),
    response: z.object({ record: recordOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [inserted] = await db
        .insert(schema.records)
        .values({
          dataset: args.dataset,
          inspiration: args.inspiration ?? null,
          ...recordValues(args),
        })
        .returning();
      if (!inserted) throw new Error("記録の保存に失敗しました");
      await saveWeight(ctx, args.dataset, args.weightDate, args.weightKg);
      ctx.invalidateQueries();
      return { record: toOut(inserted) };
    },
  }),

  updateRecord: defineAction({
    description: "指定したデータ区分の既存のととのい記録を更新します。",
    request: z.object({ id: z.number().int().positive(), ...recordFields }),
    response: z.object({ record: recordOut }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [updated] = await db
        .update(schema.records)
        .set({
          ...recordValues(args),
          // An omitted field from an older client leaves the existing selection intact.
          inspiration: args.inspiration,
        })
        .where(and(eq(schema.records.id, args.id), eq(schema.records.dataset, args.dataset)))
        .returning();
      if (!updated) throw new Error("その記録は見つかりませんでした");
      await saveWeight(ctx, args.dataset, args.weightDate, args.weightKg);
      ctx.invalidateQueries();
      return { record: toOut(updated) };
    },
  }),

  deleteRecord: defineAction({
    description: "指定したデータ区分のととのい記録を1件削除します。",
    request: z.object({ id: z.number().int().positive(), dataset: datasetEnum }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.records)
        .where(and(eq(schema.records.id, args.id), eq(schema.records.dataset, args.dataset)));
      ctx.invalidateQueries();
      return { ok: true };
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
        await saveWeight(ctx, args.dataset, args.date, args.kg);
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
