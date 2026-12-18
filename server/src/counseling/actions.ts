import { defineAction, z } from "@hatch/space-sdk";
import { and, desc, eq } from "drizzle-orm";
import { counselingEntries } from "../schema";
import { database } from "../support/database";
import { dataset, id, rank, type Dataset } from "../action-fields";
import { requireDataset } from "../deployment";
import { counselingMemoLimit, counselingTopics, hasCounselingContent, validCounselingSelections } from "./selection";

const answer = rank.nullable();
const answers = z.object({ mood: answer, sleep: answer, fatigue: answer, condition: answer, urge: answer });
const metadata = z.object({
  topic: z.enum(counselingTopics).nullable(),
  selections: z.record(z.string().max(24), z.string().max(24)),
  memo: z.string().max(counselingMemoLimit).nullable(),
});
const entry = answers.extend({ id, recordedAt: z.number().int(), ...metadata.shape });
const keyed = z.object({ dataset, id });
const write = keyed.extend({ answers, ...metadata.partial().shape });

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
  topic: counselingEntries.topic,
  selections: counselingEntries.selections,
  memo: counselingEntries.memo,
};

const matchEntry = (mode: Dataset, entryId: string) => and(
  eq(counselingEntries.dataset, mode),
  eq(counselingEntries.id, entryId),
);

function validateDetails(args: z.infer<typeof write>, previous?: z.infer<typeof metadata>) {
  const topic = args.topic === undefined ? previous?.topic ?? null : args.topic;
  const selections = args.selections ?? previous?.selections ?? {};
  const memo = args.memo === undefined ? previous?.memo ?? null : args.memo?.trim() || null;
  if (!validCounselingSelections(topic, selections)) throw new Error("選んだ相談の回答を確認してください。");
  if (!hasCounselingContent(args.answers, selections, memo)) throw new Error("残したい回答か一言を入力してください。");
  return { topic, selections, memo };
}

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
        const details = validateDetails(args);
        const [inserted] = await tx.insert(counselingEntries).values({
          id: args.id,
          dataset: args.dataset,
          recordedAt: Date.now(),
          ...args.answers,
          ...details,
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
      const saved = await database(ctx).transaction(async (tx) => {
        const where = matchEntry(args.dataset, args.id);
        const [previous] = await tx.select(columns).from(counselingEntries).where(where).limit(1);
        if (!previous) throw new Error("その記録は見つかりませんでした。");
        const [updated] = await tx.update(counselingEntries).set({ ...args.answers, ...validateDetails(args, previous) })
          .where(where).returning(columns);
        if (!updated) throw new Error("その記録は見つかりませんでした。");
        return updated;
      });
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
