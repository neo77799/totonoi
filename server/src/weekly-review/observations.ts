import { and, asc, eq, gte, lt, lte } from "drizzle-orm";
import type { Dataset } from "../action-fields";
import { dailyCheckInDay, jstCalendarDay } from "../daily/day";
import { counselingEntries, dailyCheckIns, records, supportSessions, urges, weights } from "../schema";
import type { SupportDatabase } from "../support/database";
import { readSupportHolds } from "../support/outcomes";
import { jstMidnight, type CompletedWeek } from "./week";

const dayMs = 86_400_000;
const hourMs = 60 * 60 * 1000;
const checkInOffsetMs = 6 * hourMs;
export const nearestTenth = (value: number) => Math.round(value * 10) / 10;
export const average = (numbers: number[]) => numbers.length > 0
  ? nearestTenth(numbers.reduce((total, value) => total + value, 0) / numbers.length) : null;

function coveredHours(intervals: readonly { start: number; end: number }[], day: string) {
  const start = jstMidnight(day);
  const end = start + dayMs;
  let cursor = start;
  let covered = 0;
  for (const interval of intervals) {
    const endInside = Math.min(end, interval.end);
    const from = Math.max(cursor, interval.start);
    if (endInside <= from) continue;
    covered += endInside - from;
    cursor = endInside;
  }
  return nearestTenth(covered / hourMs);
}

export async function readWeeklyObservations(
  db: SupportDatabase, dataset: Dataset, week: CompletedWeek, graphStart: string | null, now: number,
) {
  const { weekStart, weekEnd, startMs, endMs } = week;
  const rhythmStart = graphStart && graphStart > weekStart ? graphStart : weekStart;
  const rhythmStartMs = jstMidnight(rhythmStart);
  const observationEnd = Math.min(endMs + checkInOffsetMs, now + 1);
  const days = Array.from({ length: 7 }, (_, index) => jstCalendarDay(startMs + index * dayMs));

  const [observedRecords, hot, weight, counseling, checkIns, holds, sessions] = await Promise.all([
    db.select({
      id: records.id, time: records.occurredAt, method: records.method, partner: records.partner,
      amount: records.amount, pleasure: records.pleasure, estimatedMinutes: records.estimatedMinutes,
    }).from(records).where(and(
      eq(records.dataset, dataset), gte(records.occurredAt, new Date(rhythmStartMs)), lt(records.occurredAt, new Date(observationEnd)),
    )),
    db.select({ time: urges.occurredAt, level: urges.level }).from(urges).where(and(
      eq(urges.dataset, dataset), gte(urges.occurredAt, new Date(rhythmStartMs)), lt(urges.occurredAt, new Date(endMs)),
    )),
    db.select({ date: weights.date, kg: weights.kg }).from(weights).where(and(
      eq(weights.dataset, dataset), gte(weights.date, weekStart), lte(weights.date, weekEnd),
    )).orderBy(asc(weights.date)),
    db.select({
      time: counselingEntries.recordedAt, topic: counselingEntries.topic,
      mood: counselingEntries.mood, sleep: counselingEntries.sleep, fatigue: counselingEntries.fatigue,
    }).from(counselingEntries).where(and(
      eq(counselingEntries.dataset, dataset), gte(counselingEntries.recordedAt, startMs), lt(counselingEntries.recordedAt, endMs),
    )),
    db.select({ day: dailyCheckIns.day, intention: dailyCheckIns.intention }).from(dailyCheckIns).where(and(
      eq(dailyCheckIns.dataset, dataset), eq(dailyCheckIns.status, "saved"),
      gte(dailyCheckIns.day, weekStart), lte(dailyCheckIns.day, weekEnd),
    )),
    readSupportHolds(db, dataset, endMs, undefined, week),
    db.select({
      startedAt: supportSessions.startedAt, stoppedAt: supportSessions.stoppedAt, recordId: supportSessions.recordId,
      cooldownMs: supportSessions.cooldownMs,
    }).from(supportSessions).where(and(eq(supportSessions.dataset, dataset), eq(supportSessions.state, "saved"),
      gte(supportSessions.stoppedAt, startMs), lt(supportSessions.stoppedAt, endMs))),
  ]);

  const periodRecords = observedRecords.filter(({ time }) => time.getTime() < endMs);
  const actualCheckInDays = new Set(observedRecords.map(({ time }) => dailyCheckInDay(time.getTime())));
  const outcomes = holds.flatMap((hold) => {
    const status = hold.status;
    if (status === "active") return [];
    const time = status === "failed" ? hold.firstRecordAt : status === "achieved" ? hold.deadline : hold.endedAt;
    return time == null || time < startMs || time >= endMs ? []
      : [{ status, hours: Math.max(0, time - hold.startedAt) / hourMs }];
  });
  const holdIntervals = holds.map((hold) => ({
    start: hold.startedAt,
    end: Math.min(hold.deadline, hold.firstRecordAt ?? hold.endedAt ?? hold.deadline),
  })).sort((a, b) => a.start - b.start);
  const linkedSessions = new Set(sessions.map(({ recordId }) => recordId));
  const firstWeight = weight[0]?.kg;
  const lastWeight = weight.at(-1)?.kg;
  const measured = sessions.flatMap(({ startedAt, stoppedAt, cooldownMs }) => {
    if (stoppedAt == null || stoppedAt < startedAt) return [];
    const elapsed = stoppedAt - startedAt;
    return [{ day: jstCalendarDay(stoppedAt), minutes: elapsed / 60_000,
      cooldown: Math.min(elapsed, Math.max(0, cooldownMs)) / 60_000 }];
  });
  return {
    days, rhythmStartDate: rhythmStart <= weekEnd ? rhythmStart : null,
    rhythmDayCovered: (day: string) => day >= rhythmStart,
    periodRecords, hot, weight, counseling, checkIns, outcomes, measured,
    holdCoveredHours: days.map((day) => coveredHours(holdIntervals, day)),
    estimatedMinutes: periodRecords.flatMap(({ id, estimatedMinutes }) =>
      estimatedMinutes == null || linkedSessions.has(id) ? [] : [estimatedMinutes]),
    checkInActual: (day: string) => day < rhythmStart || now < jstMidnight(day) + dayMs + checkInOffsetMs
      ? null : Number(actualCheckInDays.has(day)),
    weightChange: weight.length > 1 && firstWeight != null && lastWeight != null ? nearestTenth(lastWeight - firstWeight) : null,
  };
}
export type WeeklyObservations = Awaited<ReturnType<typeof readWeeklyObservations>>;
