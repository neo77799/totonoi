import { allowsOtomo } from "../../../server/src/record-companion";
import { otomoLabel } from "../otomo/model";
import type { RecordItem, UrgeItem } from "../records/types";
import { dateKey } from "../records/dates";
import { dailyUrgeAverage } from "../records/urgeAverage";
import { isHoldActive } from "../calendar/holdPeriods";
import { visibleHoldEnd, type Hold, type Session } from "../support/model";

export const dayMs = 86_400_000;
export type RangeDays = 7 | 30 | 90 | "all";
export type Range = { start: number; end: number };
export type GraphPoint = { id: string | number; time: number; value: number };
export const ratingLevels = [1, 2, 3, 4, 5] as const;
export type RatingField = "amount" | "pleasure";

export function graphRange(today: string, days: RangeDays): Range {
  const end = Date.parse(`${today}T00:00:00+09:00`) + dayMs;
  return { start: days === "all" ? -Infinity : end - dayMs * days, end };
}

export const inRange = (time: number, { start, end }: Range) => time >= start && time < end;

export function dailyUrgePoints(urges: readonly UrgeItem[], range: Range) {
  const byDay = new Map<string, UrgeItem[]>();
  for (const urge of urges) {
    const time = Date.parse(urge.occurredAt);
    if (!inRange(time, range)) continue;
    const day = dateKey(new Date(time));
    const entries = byDay.get(day);
    if (entries) entries.push(urge);
    else byDay.set(day, [urge]);
  }
  return [...byDay].map(([day, entries]) => ({
    id: day,
    time: Date.parse(`${day}T12:00:00+09:00`),
    value: Number(dailyUrgeAverage(entries)),
    entries: entries.sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt)),
  })).sort((a, b) => a.time - b.time);
}

export function ratingBreakdown(records: readonly RecordItem[], field: RatingField) {
  const counts = new Map<number, number>(ratingLevels.map((level) => [level, 0]));
  let missing = 0;
  for (const record of records) {
    const value = record[field];
    if (value == null) {
      missing++;
      continue;
    }
    const count = counts.get(value);
    if (count != null) counts.set(value, count + 1);
  }
  return { counts, missing, entered: records.length - missing };
}

export function dailyRatingPoints(records: readonly RecordItem[], field: RatingField) {
  const groups = new Map<string, { id: string; day: string; time: number; value: number; count: number }>();
  for (const record of records) {
    const value = record[field];
    if (value == null || !ratingLevels.some((level) => level === value)) continue;
    const day = dateKey(new Date(record.occurredAt));
    const id = `${day}:${value}`;
    const previous = groups.get(id);
    if (previous) {
      previous.count++;
    } else {
      const time = Date.parse(`${day}T12:00:00+09:00`);
      groups.set(id, { id, day, time, value, count: 1 });
    }
  }
  return [...groups.values()].sort((a, b) => a.time - b.time || a.value - b.value);
}

type OtomoCount = {
  key: string;
  name: string;
  entered: boolean;
  total: number;
  amountCount: number;
  pleasureCount: number;
  labels: Map<string, number>;
  latest: number;
};

export function otomoCounts(records: readonly RecordItem[]) {
  const groups = new Map<string, OtomoCount>();
  for (const record of records) {
    const savedLabel = otomoLabel(record);
    const entered = Boolean(record.otomoId || savedLabel);
    if (!allowsOtomo(record.partner) && !entered) continue;
    const key = record.otomoId ? `otomo:${record.otomoId}` : `legacy:${record.inspiration ?? (savedLabel || "none")}`;
    const label = savedLabel || "未入力";
    const time = Date.parse(record.occurredAt);
    const group = groups.get(key) ?? { key, name: label, entered, total: 0, amountCount: 0, pleasureCount: 0, labels: new Map(), latest: time };
    if (time >= group.latest) {
      group.name = label;
      group.latest = time;
    }
    group.total++;
    if (record.amount != null) group.amountCount++;
    if (record.pleasure != null) group.pleasureCount++;
    group.labels.set(label, (group.labels.get(label) ?? 0) + 1);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "ja"));
}

export function holdRows(holds: readonly Hold[], range: Range, now: number) {
  return holds.flatMap((hold) => {
    const active = isHoldActive(hold, now);
    const end = active ? now : visibleHoldEnd(hold);
    if (active ? hold.startedAt >= range.end || end < range.start : !inRange(end, range)) return [];
    const status: Hold["status"] = active ? "active" : hold.status === "active" ? "achieved" : hold.status;
    return [{ id: hold.id, time: end, startedAt: hold.startedAt, duration: Math.max(0, end - hold.startedAt), status }];
  });
}

export function sessionRows(sessions: readonly Session[], range: Range) {
  return sessions.flatMap((session) => {
    if (session.state !== "saved" || session.stoppedAt == null || !inRange(session.stoppedAt, range)) return [];
    const elapsed = Math.max(0, session.stoppedAt - session.startedAt);
    return [{
      id: session.id,
      time: session.stoppedAt,
      elapsed,
      cooldown: Math.min(elapsed, Math.max(0, session.cooldownMs)),
      recorded: session.recordId != null,
    }];
  }).sort((a, b) => b.time - a.time);
}
