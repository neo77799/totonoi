import { dateKey, diffDays, fmtShortDate } from "../records/dates";
import type { RecordItem, UrgeItem } from "../records/types";

export function calculateStats(
  records: RecordItem[],
  urges: UrgeItem[],
  byDate: Map<string, RecordItem[]>,
  today: string,
) {
  const distinctDays = [...byDate.keys()].sort();
  const lastDay = distinctDays[distinctDays.length - 1];
  const sinceLast = lastDay ? diffDays(lastDay, today) : null;
  const monthPrefix = today.slice(0, 7);
  const monthCount = records.filter((r) => dateKey(new Date(r.occurredAt)).startsWith(monthPrefix)).length;
  const todayCount = byDate.get(today)?.length ?? 0;
  const gaps: { label: string; days: number }[] = [];
  for (let i = 1; i < distinctDays.length; i++) {
    const prev = distinctDays[i - 1];
    const cur = distinctDays[i];
    if (prev && cur) gaps.push({ label: fmtShortDate(cur), days: diffDays(prev, cur) });
  }
  const avgGap = gaps.length ? gaps.reduce((s, g) => s + g.days, 0) / gaps.length : null;
  const longestGap = gaps.length ? Math.max(...gaps.map((g) => g.days)) : null;
  const last28 = records.filter((r) => {
    const d = diffDays(dateKey(new Date(r.occurredAt)), today);
    return d >= 0 && d < 28;
  }).length;
  const firstDay = distinctDays[0];
  const spanDays = firstDay ? Math.min(28, Math.max(7, diffDays(firstDay, today) + 1)) : 28;
  const amounts = records.map((r) => r.amount).filter((v): v is number => v != null);
  const pleasures = records.map((r) => r.pleasure).filter((v): v is number => v != null);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
  const selfCount = records.filter((r) => r.partner === "self").length;
  const partnerCount = records.filter((r) => r.partner === "partner").length;
  /* ソワソワまわりの集計 */
  const todayUrges = urges.filter((u) => dateKey(new Date(u.occurredAt)) === today);
  const avgUrgeLevel = avg(urges.map((u) => u.level));
  /* ブランク日数（前回ととのいから何日目か）とソワソワ度の平均 */
  const blankBuckets = [
    { label: "0〜1日", min: 0, max: 1, levels: [] as number[] },
    { label: "2〜3日", min: 2, max: 3, levels: [] as number[] },
    { label: "4〜6日", min: 4, max: 6, levels: [] as number[] },
    { label: "7日〜", min: 7, max: Infinity, levels: [] as number[] },
  ];
  for (const u of urges) {
    const urgeTime = new Date(u.occurredAt).getTime();
    const prev = [...records].reverse().find((r) => new Date(r.occurredAt).getTime() <= urgeTime);
    if (!prev) continue;
    const blank = diffDays(dateKey(new Date(prev.occurredAt)), dateKey(new Date(u.occurredAt)));
    const bucket = blankBuckets.find((b) => blank >= b.min && blank <= b.max);
    if (bucket) bucket.levels.push(u.level);
  }
  const blankVsUrge = blankBuckets.map((b) => ({
    label: b.label,
    avgLevel: b.levels.length ? Number((b.levels.reduce((s, x) => s + x, 0) / b.levels.length).toFixed(2)) : null,
    avgLevelLabel: b.levels.length
      ? `Lv${(b.levels.reduce((s, x) => s + x, 0) / b.levels.length).toFixed(1)}`
      : "記録なし",
    count: b.levels.length,
  }));
  /* ソワソワから次にととのうまでの時間 */
  const waitHours: number[] = [];
  let pendingUrges = 0;
  for (const u of urges) {
    const urgeTime = new Date(u.occurredAt).getTime();
    const next = records.find((r) => new Date(r.occurredAt).getTime() > urgeTime);
    if (next) waitHours.push((new Date(next.occurredAt).getTime() - urgeTime) / 3600000);
    else pendingUrges += 1;
  }
  const waitBuckets = [
    { label: "〜3時間", max: 3 },
    { label: "3〜12時間", max: 12 },
    { label: "12〜24時間", max: 24 },
    { label: "1〜3日", max: 72 },
    { label: "3日〜", max: Infinity },
  ].map((b, i, arr) => ({
    label: b.label,
    count: waitHours.filter((h) => h <= b.max && (i === 0 || h > (arr[i - 1]?.max ?? 0))).length,
  }));
  const within24 = waitHours.filter((h) => h <= 24).length;
  const sortedWaits = [...waitHours].sort((a, b) => a - b);
  const medianWait = sortedWaits.length
    ? sortedWaits[Math.floor(sortedWaits.length / 2)] ?? null
    : null;
  return {
    sinceLast,
    monthCount,
    todayCount,
    gaps,
    avgGap,
    longestGap,
    perWeek: last28 / (spanDays / 7),
    avgAmount: avg(amounts),
    avgPleasure: avg(pleasures),
    selfCount,
    partnerCount,
    total: records.length,
    urgeTotal: urges.length,
    todayUrgeCount: todayUrges.length,
    todayUrgeLevel: todayUrges[todayUrges.length - 1]?.level ?? null,
    avgUrgeLevel,
    blankVsUrge,
    waitBuckets,
    waitCount: waitHours.length,
    pendingUrges,
    within24Rate: waitHours.length ? within24 / waitHours.length : null,
    medianWait,
  };
}

export type Stats = ReturnType<typeof calculateStats>;
