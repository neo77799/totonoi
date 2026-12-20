import { defineAction, z } from "@hatch/space-sdk";
import { eq } from "drizzle-orm";
import * as schema from "../schema";
import { testPresetField } from "./contract";
import { initializeTestSamples, restoreTestSamples } from "./seed";
import { requireDataset } from "../deployment";
import { rotateVerificationGeneration } from "../weekly-review/verification";

export const testDataActions = {
  seedTestData: defineAction({
    description: "検証データにサンプル記録を一度だけ投入します（投入済みなら何もしません）。",
    request: z.object({}),
    response: z.object({ seeded: z.boolean() }),
    async handler(ctx) {
      requireDataset("test");
      const seeded = await initializeTestSamples(ctx.db<typeof schema>());
      if (seeded) ctx.invalidateQueries();
      return { seeded };
    },
  }),

  resetTestData: defineAction({
    description: "検証データを選択したシナリオの初期状態に戻します。",
    request: z.object({ preset: testPresetField.optional() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, { preset = "standard" }) {
      requireDataset("test");
      const db = ctx.db<typeof schema>();
      await db.transaction(async (tx) => {
        await tx.delete(schema.counselingEntries).where(eq(schema.counselingEntries.dataset, "test"));
        await tx.delete(schema.counselingChatDays).where(eq(schema.counselingChatDays.dataset, "test"));
        await tx.delete(schema.dailyCheckIns).where(eq(schema.dailyCheckIns.dataset, "test"));
        await tx.delete(schema.supportSessions).where(eq(schema.supportSessions.dataset, "test"));
        await tx.delete(schema.supportPlans).where(eq(schema.supportPlans.dataset, "test"));
        await tx.delete(schema.records).where(eq(schema.records.dataset, "test"));
        await tx.delete(schema.supportHolds).where(eq(schema.supportHolds.dataset, "test"));
        await tx.delete(schema.urges).where(eq(schema.urges.dataset, "test"));
        await tx.delete(schema.graphSettings).where(eq(schema.graphSettings.dataset, "test"));
        await tx.delete(schema.weights).where(eq(schema.weights.dataset, "test"));
        await tx.delete(schema.otomoSettings).where(eq(schema.otomoSettings.dataset, "test"));
        await tx.delete(schema.shopBook).where(eq(schema.shopBook.dataset, "test"));
        await tx.delete(schema.weeklyReviews).where(eq(schema.weeklyReviews.dataset, "test"));
        await tx.delete(schema.weeklyReviewNotices).where(eq(schema.weeklyReviewNotices.dataset, "test"));
        await rotateVerificationGeneration(tx);
        await restoreTestSamples(tx, preset);
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
};
