import { allowsOtomo } from "../../../server/src/record-companion";
import { otomoLabel } from "../otomo/model";
import type { RecordItem } from "../records/types";
import { isHoldActive } from "../calendar/holdPeriods";
import { visibleHoldEnd, type Hold, type Session } from "../support/model";

export const dayMs = 86_400_000;
export type RangeDays = 7 | 30 | 90 | "all";
export type Range = { start: number; end: number };
export type GraphPoint = { id: string | number; time: number; value: number };

export function graphRange(today: string, days: RangeDays): Range {
  const end = Date.parse(`${today}T00:00:00+09:00`) + dayMs;
  return { start: days === "all" ? -Infinity : end - dayMs * days, end };
}

export const inRange = (time: number, { start, end }: Range) => time >= start && time < end;

export function recordPoints(records: readonly RecordItem[], field: "amount" | "pleasure"): GraphPoint[] {
  return records.flatMap((record) => {
    const value = record[field];
    return value == null ? [] : [{ id: record.id, time: Date.parse(record.occurredAt), value }];
  });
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
