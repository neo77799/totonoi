import { defineAction, z } from "@hatch/space-sdk";
import { and, desc, eq } from "drizzle-orm";
import { counselingEntries } from "../schema";
import { database } from "../support/database";
import { dataset, id, rank, type Dataset } from "../action-fields";
import { requireDataset } from "../deployment";

const answer = rank.nullable();
const answers = z.object({ mood: answer, sleep: answer, fatigue: answer, condition: answer, urge: answer });
const entry = answers.extend({ id, recordedAt: z.number().int() });
const keyed = z.object({ dataset, id });
const write = keyed.extend({ answers });

export type CounselingAnswers = z.infer<typeof answers>;
export type CounselingEntry = z.infer<typeof entry>;

const columns = {
  id: counselingEntries.id,
  recordedAt: counselingEntries.recordedAt,
  mood: counselingEntries.mood,
  sleep: counselingEntries.sleep,
  fatigue: counselingEntries.fatigue,
  condition: counselingEntries.condition,
  urge: counselingEntries.urge,
};

const matchEntry = (mode: Dataset, entryId: string) => and(
  eq(counselingEntries.dataset, mode),
  eq(counselingEntries.id, entryId),
);

export const counselingActions = {
  listCounseling: defineAction({
    description: "指定したデータ区分の『今日のようす』を新しい順で表示します。",
    request: z.object({ dataset }),
    response: z.object({ entries: z.array(entry) }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const entries = await database(ctx).select(columns).from(counselingEntries)
        .where(eq(counselingEntries.dataset, args.dataset))
        .orderBy(desc(counselingEntries.recordedAt), desc(counselingEntries.id));
      return { entries };
    },
  }),

  addCounseling: defineAction({
    description: "本人が選んだ回答を『今日のようす』に追加します。",
    request: write,
    response: z.object({ entry }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const saved = await database(ctx).transaction(async (tx) => {
        const [inserted] = await tx.insert(counselingEntries).values({
          id: args.id,
          dataset: args.dataset,
          recordedAt: Date.now(),
          ...args.answers,
        }).onConflictDoNothing({ target: [counselingEntries.dataset, counselingEntries.id] }).returning(columns);
        if (inserted) return inserted;
        const [existing] = await tx.select(columns).from(counselingEntries).where(matchEntry(args.dataset, args.id)).limit(1);
        if (!existing) throw new Error("今日のようすを保存できませんでした。");
        return existing;
      });
      ctx.invalidateQueries();
      return { entry: saved };
    },
  }),

  updateCounseling: defineAction({
    description: "『今日のようす』の回答を1件更新します。",
    request: write,
    response: z.object({ entry }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const [saved] = await database(ctx).update(counselingEntries).set(args.answers)
        .where(matchEntry(args.dataset, args.id)).returning(columns);
      if (!saved) throw new Error("その記録は見つかりませんでした。");
      ctx.invalidateQueries();
      return { entry: saved };
    },
  }),

  deleteCounseling: defineAction({
    description: "『今日のようす』を1件削除します。",
    request: keyed,
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      await database(ctx).delete(counselingEntries).where(matchEntry(args.dataset, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
};
