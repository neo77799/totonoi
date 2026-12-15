import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, eq } from "drizzle-orm";
import * as schema from "./schema";

const datasetEnum = z.enum(["prod", "test"]);
type Dataset = z.infer<typeof datasetEnum>;

const rank = z.number().int().min(1).max(5).nullable().optional();
const recordFields = {
  dataset: datasetEnum,
  occurredAt: z.string().min(1),
  method: z.string().trim().max(40).nullable().optional(),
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

async function saveWeight(
  ctx: Ctx,
  dataset: Dataset,
  date: string | undefined,
  kg: number | null | undefined,
) {
  if (!date || kg == null) return;
  const db = ctx.db<typeof schema>();
  const existing = await db
    .select()
    .from(schema.weights)
    .where(and(eq(schema.weights.dataset, dataset), eq(schema.weights.date, date)));
  if (existing.length > 0) {
    await db
      .update(schema.weights)
      .set({ kg, updatedAt: new Date() })
      .where(and(eq(schema.weights.dataset, dataset), eq(schema.weights.date, date)));
  } else {
    await db.insert(schema.weights).values({ dataset, date, kg });
  }
}

function parseDate(value: string): Date {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error("日時の形式が正しくありません");
  return d;
}

/* ---------- 検証データのサンプル ---------- */
const pad = (n: number) => String(n).padStart(2, "0");
function tokyoTodayKey(): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}
function shiftKey(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

type Sample = {
  offset: number;
  time: string;
  method: string;
  partner: "self" | "partner";
  amount: number | null;
  pleasure: number | null;
  memo?: string;
};
const SAMPLE_RECORDS: Sample[] = [
  { offset: -46, time: "23:10", method: "おてて", partner: "self", amount: 3, pleasure: 4 },
  { offset: -43, time: "22:40", method: "おもちゃ", partner: "self", amount: 4, pleasure: 5 },
  { offset: -40, time: "23:30", method: "おてて", partner: "self", amount: 3, pleasure: 3 },
  { offset: -36, time: "21:15", method: "なかよし", partner: "partner", amount: 5, pleasure: 5, memo: "サンプル記録" },
  { offset: -33, time: "23:05", method: "おてて", partner: "self", amount: 2, pleasure: 3 },
  { offset: -29, time: "22:50", method: "おもちゃ", partner: "self", amount: 4, pleasure: 4 },
  { offset: -26, time: "23:20", method: "おてて", partner: "self", amount: 3, pleasure: 4 },
  { offset: -22, time: "08:05", method: "ゆめの中で", partner: "self", amount: null, pleasure: null },
  { offset: -19, time: "23:40", method: "おてて", partner: "self", amount: 4, pleasure: 5 },
  { offset: -16, time: "22:30", method: "なかよし", partner: "partner", amount: 4, pleasure: 5 },
  { offset: -13, time: "23:15", method: "おてて", partner: "self", amount: 3, pleasure: 3 },
  { offset: -10, time: "21:45", method: "おもちゃ", partner: "self", amount: 5, pleasure: 5 },
  { offset: -10, time: "23:55", method: "おてて", partner: "self", amount: 2, pleasure: 3 },
  { offset: -7, time: "23:00", method: "おてて", partner: "self", amount: 3, pleasure: 4 },
  { offset: -4, time: "22:20", method: "ひみつ", partner: "self", amount: 4, pleasure: 4 },
  { offset: -4, time: "23:50", method: "おてて", partner: "self", amount: 2, pleasure: 2 },
  { offset: -4, time: "23:59", method: "おてて", partner: "self", amount: 1, pleasure: 2 },
  { offset: -2, time: "23:25", method: "おてて", partner: "self", amount: 4, pleasure: 5, memo: "サンプル記録" },
];
const SAMPLE_WEIGHTS: { offset: number; kg: number }[] = [
  { offset: -46, kg: 69.2 },
  { offset: -33, kg: 68.7 },
  { offset: -22, kg: 68.9 },
  { offset: -13, kg: 68.1 },
  { offset: -4, kg: 67.8 },
];

/* ソワソワのサンプル：ブランクが続くほど度合いが上がり、翌日あたりにととのう流れ */
const SAMPLE_URGES: { offset: number; time: string; level: number }[] = [
  { offset: -45, time: "22:15", level: 2 },
  { offset: -44, time: "23:05", level: 3 },
  { offset: -38, time: "21:40", level: 3 },
  { offset: -37, time: "22:50", level: 4 },
  { offset: -31, time: "22:20", level: 2 },
  { offset: -30, time: "23:10", level: 4 },
  { offset: -24, time: "22:35", level: 3 },
  { offset: -23, time: "23:20", level: 5 },
  { offset: -18, time: "21:55", level: 3 },
  { offset: -17, time: "22:45", level: 4 },
  { offset: -11, time: "22:10", level: 4 },
  { offset: -8, time: "23:00", level: 3 },
  { offset: -5, time: "22:30", level: 4 },
  { offset: -3, time: "22:05", level: 3 },
  { offset: -1, time: "22:40", level: 4 },
];

async function seedTest(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const today = tokyoTodayKey();
  for (const s of SAMPLE_RECORDS) {
    await db.insert(schema.records).values({
      dataset: "test",
      occurredAt: new Date(`${shiftKey(today, s.offset)}T${s.time}:00+09:00`),
      method: s.method,
      partner: s.partner,
      amount: s.amount,
      pleasure: s.pleasure,
      memo: s.memo ?? null,
    });
  }
  for (const w of SAMPLE_WEIGHTS) {
    await db.insert(schema.weights).values({ dataset: "test", date: shiftKey(today, w.offset), kg: w.kg });
  }
  await seedTestUrges(ctx);
}

async function seedTestUrges(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const today = tokyoTodayKey();
  for (const u of SAMPLE_URGES) {
    await db.insert(schema.urges).values({
      dataset: "test",
      occurredAt: new Date(`${shiftKey(today, u.offset)}T${u.time}:00+09:00`),
      level: u.level,
    });
  }
}

export const Actions = {
  listAll: defineAction({
    description: "指定したデータ区分（prod=本番 / test=検証）のととのい記録・ソワソワ記録・体重記録を取得します。",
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
        /* 既存の検証データにも、ソワソワのサンプルだけ一度足す */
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
          occurredAt: parseDate(args.occurredAt),
          method: args.method || null,
          partner: args.partner ?? null,
          amount: args.amount ?? null,
          pleasure: args.pleasure ?? null,
          memo: args.memo || null,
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
          occurredAt: parseDate(args.occurredAt),
          method: args.method || null,
          partner: args.partner ?? null,
          amount: args.amount ?? null,
          pleasure: args.pleasure ?? null,
          memo: args.memo || null,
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
    description: "指定したデータ区分にソワソワ記録を1件追加します（日時とソワソワ度1〜5）。",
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
    description: "指定したデータ区分の既存のソワソワ記録（日時・度合い）を更新します。",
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
    description: "指定したデータ区分のソワソワ記録を1件削除します。",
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
