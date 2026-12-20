import { defineAction, z, type Ctx } from "@hatch/space-sdk";
import { and, desc, eq, lt, sql } from "drizzle-orm";
import { dataset, type Dataset } from "../action-fields";
import { requireDataset } from "../deployment";
import { weeklyReviews } from "../schema";
import { database } from "../support/database";
import { readWeeklyReviewInputs } from "./inputs";
import { buildStructuredReview, chartCatalog, structuredReview, structuredWrite } from "./structured";
import { readVerificationGeneration, verificationGenerationField } from "./verification";
import { weeklyReviewNoticeActions } from "./notices";
import { completedWeek, latestCompletedWeekStart } from "./week";

const date = z.iso.date();
const body = z.string().trim().min(1).max(2000);
const comment = z.string().trim().min(1).max(240);
const week = { dataset, weekStart: date, weekEnd: date };
const review = z.object({
  weekStart: date,
  weekEnd: date,
  body,
  totomaruComment: comment,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  structured: structuredReview.nullable(),
});

function rowToReview({ weekStart, weekEnd, body, totomaruComment, createdAt, updatedAt, structured }: typeof weeklyReviews.$inferSelect) {
  return { weekStart, weekEnd, body, totomaruComment, createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString(), structured };
}

function requireMuseOwner(ctx: Ctx, target: Dataset) {
  requireDataset(target);
  // The host supplies this viewer. A page's owner session has no Muse delegate.
  const viewer: unknown = "viewer" in ctx ? ctx.viewer : undefined;
  if (!viewer || typeof viewer !== "object" || !("source" in viewer) || viewer.source !== "local"
    || !("authenticated" in viewer) || viewer.authenticated !== true
    || !("isOwner" in viewer) || viewer.isOwner !== true
    || !("delegate" in viewer) || (viewer.delegate !== "agent" && viewer.delegate !== "schedule")
    || ("onBehalfOf" in viewer && viewer.onBehalfOf != null)) {
    throw new Error("週間総評の作成・変更は、スペースの所有者のMuseから実行してください。");
  }
}

const nonNegativeCount = z.number().int().nonnegative();

export const weeklyReviewActions = {
  ...weeklyReviewNoticeActions,
  listWeeklyReviews: defineAction({
    description: "このスペースの週間総評を新しい週から取得します。",
    request: z.object({ dataset, beforeWeekStart: date.optional(), limit: z.number().int().min(1).max(24).default(12) }),
    response: z.object({ reviews: z.array(review), nextBeforeWeekStart: date.nullable(), latestCompletedWeekStart: date }),
    async handler(ctx, { dataset, beforeWeekStart, limit }) {
      requireDataset(dataset);
      const rows = await database(ctx).select().from(weeklyReviews).where(and(
        eq(weeklyReviews.dataset, dataset), beforeWeekStart ? lt(weeklyReviews.weekStart, beforeWeekStart) : undefined,
      )).orderBy(desc(weeklyReviews.weekStart)).limit(limit + 1);
      const visible = rows.slice(0, limit);
      return {
        reviews: visible.map(rowToReview),
        nextBeforeWeekStart: rows.length > limit ? visible.at(-1)?.weekStart ?? null : null,
        latestCompletedWeekStart: latestCompletedWeekStart(Date.now()),
      };
    },
  }),
  getWeeklyReview: defineAction({
    description: "指定した週の週間総評を取得します。",
    request: z.object({ dataset, weekStart: date }),
    response: z.object({ review: review.nullable() }),
    async handler(ctx, { dataset, weekStart }) {
      requireDataset(dataset);
      const [row] = await database(ctx).select().from(weeklyReviews).where(and(
        eq(weeklyReviews.dataset, dataset), eq(weeklyReviews.weekStart, weekStart),
      )).limit(1);
      return { review: row ? rowToReview(row) : null };
    },
  }),
  getWeeklyReviewInputs: defineAction({
    description: "所有者のMuseが週間総評を作るために、指定した完了週の件数と集計値を取得します。",
    request: z.object(week),
    response: z.object({
      ...week, rhythmStartDate: date.nullable(), totonoiCount: nonNegativeCount,
      hot: z.object({ count: nonNegativeCount, average: z.number().nullable() }),
      weight: z.object({ count: nonNegativeCount, changeKg: z.number().nullable() }),
      holds: z.object({ achieved: nonNegativeCount, failed: nonNegativeCount, ended: nonNegativeCount }),
      counselingCount: nonNegativeCount, dailyCheckInCount: nonNegativeCount,
      verificationGeneration: verificationGenerationField,
      ...chartCatalog.shape,
    }),
    async handler(ctx, { dataset, weekStart, weekEnd }) {
      requireMuseOwner(ctx, dataset);
      const now = Date.now();
      const period = completedWeek(weekStart, now, weekEnd);
      return await database(ctx).transaction(async (db) => ({
        ...await readWeeklyReviewInputs(db, dataset, period, now),
        verificationGeneration: dataset === "test" ? await readVerificationGeneration(db) : null,
      }));
    },
  }),
  saveWeeklyReview: defineAction({
    description: "所有者のMuseが週間総評を保存します。同じ区分・週がすでにあれば内容を更新します。",
    request: z.object({
      ...week, body, totomaruComment: comment,
      verificationGeneration: verificationGenerationField.optional(),
      structured: structuredWrite.optional(),
    }),
    response: z.object({ review }),
    async handler(ctx, { verificationGeneration, structured, ...args }) {
      requireMuseOwner(ctx, args.dataset);
      const now = new Date(Date.now());
      const period = completedWeek(args.weekStart, now.getTime(), args.weekEnd);
      const [saved] = await database(ctx).transaction(async (db) => {
        const expected = args.dataset === "test" ? await readVerificationGeneration(db) : null;
        if ((verificationGeneration ?? null) !== expected) {
          throw new Error("データ区分や検証シナリオが変わりました。週間総評の集計からやり直してください。");
        }
        const structure = structured
          ? buildStructuredReview(structured, await readWeeklyReviewInputs(db, args.dataset, period, now.getTime()))
          : null;
        return await db.insert(weeklyReviews).values({
          ...args, structured: structure, createdAt: now, updatedAt: now,
        }).onConflictDoUpdate({
          target: [weeklyReviews.dataset, weeklyReviews.weekStart],
          set: {
            body: args.body,
            totomaruComment: args.totomaruComment,
            structured: structure,
            updatedAt: sql`case when ${weeklyReviews.body} = excluded.body
              and ${weeklyReviews.totomaruComment} = excluded.totomaru_comment
              and ${weeklyReviews.structured} is excluded.structured
              then ${weeklyReviews.updatedAt} else excluded.updated_at end`,
          },
          setWhere: structure == null ? sql`${weeklyReviews.structured} is null` : undefined,
        }).returning();
      });
      if (!saved) throw new Error("カテゴリー別の週間総評です。最新の手順に沿って保存してください。");
      ctx.invalidateQueries();
      return { review: rowToReview(saved) };
    },
  }),
  deleteWeeklyReview: defineAction({
    description: "所有者のMuseが指定された週の総評を削除します。",
    request: z.object({ dataset, weekStart: date }),
    response: z.object({ deleted: z.boolean() }),
    async handler(ctx, { dataset, weekStart }) {
      requireMuseOwner(ctx, dataset);
      completedWeek(weekStart, Date.now());
      const [removed] = await database(ctx).delete(weeklyReviews).where(and(
        eq(weeklyReviews.dataset, dataset), eq(weeklyReviews.weekStart, weekStart),
      )).returning({ weekStart: weeklyReviews.weekStart });
      if (removed) ctx.invalidateQueries();
      return { deleted: removed != null };
    },
  }),
};
