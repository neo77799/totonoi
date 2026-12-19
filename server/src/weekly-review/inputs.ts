import { and, asc, avg, count, eq, gte, lt, lte } from "drizzle-orm";
import type { Dataset } from "../action-fields";
import { readGraphStartDate } from "../graph-settings";
import { counselingEntries, dailyCheckIns, records, urges, weights } from "../schema";
import type { SupportDatabase } from "../support/database";
import { readSupportHolds } from "../support/outcomes";
import { jstMidnight, type CompletedWeek } from "./week";

const nearestTenth = (value: number) => Math.round(value * 10) / 10;

export async function readWeeklyReviewInputs(db: SupportDatabase, dataset: Dataset, week: CompletedWeek) {
  const { weekStart, weekEnd, startMs, endMs } = week;
  const graphStartDate = await readGraphStartDate(db, dataset);
  const rhythmStartDate = graphStartDate && graphStartDate > weekStart ? graphStartDate : weekStart;
  const start = new Date(jstMidnight(rhythmStartDate));
  const end = new Date(endMs);

  const [[totonoi], [hot], measured, [counseling], [checkIn], holdRows] = await Promise.all([
    db.select({ count: count() }).from(records).where(and(
      eq(records.dataset, dataset), gte(records.occurredAt, start), lt(records.occurredAt, end),
    )),
    db.select({ count: count(), average: avg(urges.level) }).from(urges).where(and(
      eq(urges.dataset, dataset), gte(urges.occurredAt, start), lt(urges.occurredAt, end),
    )),
    db.select({ kg: weights.kg }).from(weights).where(and(
      eq(weights.dataset, dataset), gte(weights.date, weekStart), lte(weights.date, weekEnd),
    )).orderBy(asc(weights.date)),
    db.select({ count: count() }).from(counselingEntries).where(and(
      eq(counselingEntries.dataset, dataset), gte(counselingEntries.recordedAt, startMs), lt(counselingEntries.recordedAt, endMs),
    )),
    db.select({ count: count() }).from(dailyCheckIns).where(and(
      eq(dailyCheckIns.dataset, dataset), eq(dailyCheckIns.status, "saved"),
      gte(dailyCheckIns.day, weekStart), lte(dailyCheckIns.day, weekEnd),
    )),
    readSupportHolds(db, dataset, endMs, undefined, week),
  ]);

  const holds = { achieved: 0, failed: 0, ended: 0 };
  for (const hold of holdRows) {
    if (hold.status === "active") continue;
    const outcomeAt = hold.status === "failed" ? hold.firstRecordAt
      : hold.status === "achieved" ? hold.deadline : hold.endedAt;
    if (outcomeAt != null && outcomeAt >= startMs && outcomeAt < endMs) holds[hold.status]++;
  }

  const firstWeight = measured[0]?.kg;
  const lastWeight = measured.at(-1)?.kg;
  return {
    dataset, weekStart, weekEnd,
    rhythmStartDate: rhythmStartDate <= weekEnd ? rhythmStartDate : null,
    totonoiCount: totonoi?.count ?? 0,
    hot: { count: hot?.count ?? 0, average: hot?.average == null ? null : nearestTenth(Number(hot.average)) },
    weight: { count: measured.length, changeKg: measured.length > 1 && firstWeight != null && lastWeight != null
      ? nearestTenth(lastWeight - firstWeight) : null },
    holds,
    counselingCount: counseling?.count ?? 0,
    dailyCheckInCount: checkIn?.count ?? 0,
  };
}
