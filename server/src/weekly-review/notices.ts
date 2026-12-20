import { defineAction, z } from "@hatch/space-sdk";
import { and, eq, isNull, sql } from "drizzle-orm";
import { dataset, type Dataset } from "../action-fields";
import { requireDataset } from "../deployment";
import { weeklyReviewNotices, weeklyReviews } from "../schema";
import { database } from "../support/database";
import { verificationGenerationField, verificationGenerationValue } from "./verification";
import { latestCompletedWeekStart } from "./week";

const notice = z.object({
  weekStart: z.iso.date(),
  weekEnd: z.iso.date(),
  verificationGeneration: verificationGenerationField,
}).nullable();

const byWeek = (target: Dataset, weekStart: string) =>
  and(eq(weeklyReviews.dataset, target), eq(weeklyReviews.weekStart, weekStart));

export const weeklyReviewNoticeActions = {
  getWeeklyReviewNotice: defineAction({
    description: "ホームにまだ表示していない直前の完了週の週間総評を確認します。",
    request: z.object({ dataset }),
    response: z.object({ notice, verificationGeneration: verificationGenerationField }),
    async handler(ctx, { dataset }) {
      requireDataset(dataset);
      const db = database(ctx);
      const candidate = db.select({
        weekStart: weeklyReviews.weekStart,
        weekEnd: weeklyReviews.weekEnd,
      }).from(weeklyReviews).leftJoin(weeklyReviewNotices, and(
        eq(weeklyReviewNotices.dataset, weeklyReviews.dataset),
        eq(weeklyReviewNotices.weekStart, weeklyReviews.weekStart),
      )).where(and(byWeek(dataset, latestCompletedWeekStart(Date.now())), isNull(weeklyReviewNotices.requestId))).as("candidate");
      const [state] = await db.select({
        weekStart: candidate.weekStart,
        weekEnd: candidate.weekEnd,
        verificationGeneration: dataset === "test" ? verificationGenerationValue : sql<null>`null`,
      }).from(sql`(select 1)`).leftJoin(candidate, sql`true`);
      const verificationGeneration = state?.verificationGeneration ?? null;
      return {
        notice: state?.weekStart && state.weekEnd ? { weekStart: state.weekStart, weekEnd: state.weekEnd, verificationGeneration } : null,
        verificationGeneration,
      };
    },
  }),

  claimWeeklyReviewNotice: defineAction({
    description: "週間総評のホーム通知を同じ週に一度だけ表示できるよう使用済みにします。",
    request: z.object({
      dataset, weekStart: z.iso.date(), requestId: z.uuid(),
      verificationGeneration: verificationGenerationField.optional(),
    }),
    response: z.object({ claimed: z.boolean() }),
    async handler(ctx, { dataset, weekStart, requestId, verificationGeneration }) {
      requireDataset(dataset);
      if (weekStart !== latestCompletedWeekStart(Date.now()) || (dataset === "test") !== (verificationGeneration != null)) {
        return { claimed: false };
      }
      const db = database(ctx);
      // Check the completed review and verification generation in the same statement that claims it.
      const [claimed] = await db.insert(weeklyReviewNotices).select(db.select({
        dataset: weeklyReviews.dataset,
        weekStart: weeklyReviews.weekStart,
        requestId: sql<string>`${requestId}`.as("request_id"),
      }).from(weeklyReviews).where(and(
        byWeek(dataset, weekStart),
        dataset === "test" ? eq(verificationGenerationValue, verificationGeneration) : undefined,
      ))).onConflictDoUpdate({
        target: [weeklyReviewNotices.dataset, weeklyReviewNotices.weekStart],
        set: { requestId },
        setWhere: eq(weeklyReviewNotices.requestId, requestId),
      }).returning({ requestId: weeklyReviewNotices.requestId });
      return { claimed: claimed != null };
    },
  }),
};
