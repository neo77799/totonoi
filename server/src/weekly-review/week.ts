import { jstCalendarDay } from "../daily/day";

const dayMillis = 24 * 60 * 60 * 1000;
const dateKey = (utc: number) => new Date(utc).toISOString().slice(0, 10);
const utcMidnight = (date: string) => Date.parse(`${date}T00:00:00Z`);
export const jstMidnight = (date: string) => Date.parse(`${date}T00:00:00+09:00`);

export function latestCompletedWeekStart(now: number) {
  const today = utcMidnight(jstCalendarDay(now));
  const daysSinceMonday = (new Date(today).getUTCDay() + 6) % 7;
  return dateKey(today - dayMillis * (daysSinceMonday + 7));
}

export function completedWeek(weekStart: string, now: number, weekEnd?: string) {
  const startUtc = utcMidnight(weekStart);
  if (new Date(startUtc).getUTCDay() !== 1 || weekStart > latestCompletedWeekStart(now)) {
    throw new Error("対象期間の開始日には、終了済みの週の月曜日を指定してください。");
  }
  const end = dateKey(startUtc + 6 * dayMillis);
  if (weekEnd !== undefined && weekEnd !== end) {
    throw new Error("対象期間の終了日には、同じ週の日曜日を指定してください。");
  }
  const startMs = jstMidnight(weekStart);
  return { weekStart, weekEnd: end, startMs, endMs: startMs + 7 * dayMillis };
}

export type CompletedWeek = ReturnType<typeof completedWeek>;
