import { dateKey, diffDays, fmtShortDate } from "../records/dates";
import type { RecordItem, UrgeItem } from "../records/types";

const hourMs = 3_600_000;
const dayMs = 24 * hourMs;

export function calculateStats(
  records: RecordItem[],
  urges: UrgeItem[],
  byDate: Map<string, RecordItem[]>,
  today: string,
  now = Date.now(),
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
  const spanDays = firstDay ? Math.min(28, Math.max(7, diffDays(firstDay, today) + 1)) : 28;
  const amounts = records.map((r) => r.amount).filter((v): v is number => v != null);
  const pleasures = records.map((r) => r.pleasure).filter((v): v is number => v != null);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
  const selfCount = records.filter((r) => r.partner === "self").length;
  const partnerCount = records.filter((r) => r.partner === "partner").length;
  /* ほてほてまわりの集計 */
  const timedUrges = urges.map(({ occurredAt, level }) => {
    const date = new Date(occurredAt);
    return { level, time: date.getTime(), day: dateKey(date) };
  })
    .sort((a, b) => a.time - b.time);
  const todayUrges = timedUrges.filter((urge) => urge.day === today);
  const avgUrgeLevel = avg(urges.map((u) => u.level));
  /* ブランク日数（前回ととのいから何日目か）とほてほて度の平均 */
  const blankBuckets = [
    { label: "0〜1日", min: 0, max: 1, levels: [] as number[] },
    { label: "2〜3日", min: 2, max: 3, levels: [] as number[] },
    { label: "4〜6日", min: 4, max: 6, levels: [] as number[] },
    { label: "7日〜", min: 7, max: Infinity, levels: [] as number[] },
  ];
  const recordTimes = records.map((record) => Date.parse(record.occurredAt)).sort((a, b) => a - b);
  const waitHours: number[] = [];
  let within24 = 0;
  let within24Total = 0;
  let nextWaitUpdate = Infinity;
  let nextIndex = 0;
  let next = recordTimes[nextIndex];
  let previousRecordDay: string | undefined;
  for (const { time, day, level } of timedUrges) {
    if (time > now) {
      nextWaitUpdate = Math.min(nextWaitUpdate, time);
      break;
    }
    let previous: number | undefined;
    // A record at the exact urge time counts as previous. The next one must be later.
    while (next != null && next <= time) {
      previous = next;
      next = recordTimes[++nextIndex];
    }
    if (previous != null) previousRecordDay = dateKey(new Date(previous));
    if (previousRecordDay) {
      const blank = diffDays(previousRecordDay, day);
      const bucket = blankBuckets.find((bucket) => blank >= bucket.min && blank <= bucket.max);
      bucket?.levels.push(level);
    }

    if (next != null && next <= now) {
      waitHours.push((next - time) / hourMs);
      if (next - time <= dayMs) within24++;
      within24Total++;
    } else {
      const deadline = time + dayMs;
      if (deadline <= now) within24Total++;
      else nextWaitUpdate = Math.min(nextWaitUpdate, deadline);
      if (next != null) nextWaitUpdate = Math.min(nextWaitUpdate, next);
    }
  }
  const blankVsUrge = blankBuckets.map((b) => ({
    label: b.label,
    avgLevel: b.levels.length ? Number((b.levels.reduce((s, x) => s + x, 0) / b.levels.length).toFixed(2)) : null,
    avgLevelLabel: b.levels.length
      ? `Lv${(b.levels.reduce((s, x) => s + x, 0) / b.levels.length).toFixed(1)}`
      : "記録なし",
    count: b.levels.length,
  }));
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
  waitHours.sort((a, b) => a - b);
  const middle = Math.floor(waitHours.length / 2);
  const upperMiddle = waitHours[middle];
  const lowerMiddle = waitHours[Math.floor((waitHours.length - 1) / 2)];
  const medianWait = upperMiddle == null || lowerMiddle == null ? null : (upperMiddle + lowerMiddle) / 2;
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
    within24Rate: within24Total ? within24 / within24Total : null,
    within24Total,
    nextWaitUpdate,
    medianWait,
  };
}

export type Stats = ReturnType<typeof calculateStats>;
