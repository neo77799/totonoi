import { defineAction, z } from "@hatch/space-sdk";
import { eq } from "drizzle-orm";
import { dataset, type Dataset } from "./action-fields";
import { jstCalendarDay } from "./daily/day";
import { requireDataset } from "./deployment";
import { graphSettings } from "./schema";
import { database, type SupportDatabase } from "./support/database";

const startDate = z.iso.date();

export async function readGraphStartDate(db: SupportDatabase, mode: Dataset) {
  const [settings] = await db.select().from(graphSettings).where(eq(graphSettings.dataset, mode)).limit(1);
  return settings?.startDate ?? null;
}

export async function initializeGraphStartDate(db: SupportDatabase, mode: Dataset, occurredAt: Date, now: number) {
  const today = jstCalendarDay(now);
  if (jstCalendarDay(occurredAt.getTime()) !== today || occurredAt.getTime() > now) return;
  await db.insert(graphSettings).values({ dataset: mode, startDate: today }).onConflictDoNothing();
}

export const graphSettingsActions = {
  getGraphSettings: defineAction({
    description: "グラフの集計開始日を取得します。",
    request: z.object({ dataset }),
    response: z.object({ startDate: startDate.nullable() }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      return { startDate: await readGraphStartDate(database(ctx), args.dataset) };
    },
  }),
  setGraphStartDate: defineAction({
    description: "グラフの集計開始日を変更します。",
    request: z.object({ dataset, startDate }),
    response: z.object({ startDate }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      if (args.startDate > jstCalendarDay(Date.now())) throw new Error("今日以前の日付を選んでください。");
      await database(ctx).insert(graphSettings).values(args).onConflictDoUpdate({
        target: graphSettings.dataset, set: { startDate: args.startDate },
      });
      ctx.invalidateQueries();
      return { startDate: args.startDate };
    },
  }),
};
