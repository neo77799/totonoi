import { diffDays, fmtShortDate } from "../records/dates";
import type { RecordItem, UrgeItem } from "../records/types";

import { average } from "./average";
import { calculateUrgeStats } from "./calculateUrgeStats";

export function calculateStats(
  records: RecordItem[],
  urges: UrgeItem[],
  byDate: Map<string, RecordItem[]>,
  today: string,
  now = Date.now(),
  startDate?: string,
) {
  const distinctDays = [...byDate.keys()].sort();
  const lastDay = distinctDays[distinctDays.length - 1];
  const sinceLast = lastDay ? diffDays(lastDay, today) : null;
  const monthPrefix = today.slice(0, 7);
  const monthCount = distinctDays.reduce((total, date) => total + (date.startsWith(monthPrefix) ? byDate.get(date)?.length ?? 0 : 0), 0);
  const todayCount = byDate.get(today)?.length ?? 0;
  const gaps: { label: string; days: number }[] = [];
  for (let i = 1; i < distinctDays.length; i++) {
    const prev = distinctDays[i - 1];
    const cur = distinctDays[i];
    if (prev && cur) gaps.push({ label: fmtShortDate(cur), days: diffDays(prev, cur) });
  }
  const avgGap = gaps.length ? gaps.reduce((s, g) => s + g.days, 0) / gaps.length : null;
  const longestGap = gaps.length ? Math.max(...gaps.map((g) => g.days)) : null;
  const last28 = distinctDays.reduce((total, date) => {
    const daysAgo = diffDays(date, today);
    return total + (daysAgo >= 0 && daysAgo < 28 ? byDate.get(date)?.length ?? 0 : 0);
  }, 0);
  const firstDay = distinctDays[0];
  const spanDays = startDate ? Math.min(28, diffDays(startDate, today) + 1)
    : firstDay ? Math.min(28, Math.max(7, diffDays(firstDay, today) + 1)) : 28;
  const amounts = records.map((r) => r.amount).filter((v): v is number => v != null);
  const pleasures = records.map((r) => r.pleasure).filter((v): v is number => v != null);
  const selfCount = records.filter((r) => r.partner === "self").length;
  const partnerCount = records.filter((r) => r.partner === "partner").length;
  return {
    sinceLast,
    monthCount,
    todayCount,
    gaps,
    avgGap,
    longestGap,
    perWeek: spanDays < 7 ? null : last28 / (spanDays / 7),
    avgAmount: average(amounts),
    avgPleasure: average(pleasures),
    selfCount,
    partnerCount,
    total: records.length,
    ...calculateUrgeStats(records, urges, today, now),
  };
}

export type Stats = ReturnType<typeof calculateStats>;
