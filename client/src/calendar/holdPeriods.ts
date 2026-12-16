import { dateKey, toOccurredAt } from "../records/dates";
import { visibleHoldEnd, type Hold } from "../support/model";

const DAY = 86_400_000;

export function holdsOnDay(key: string, holds: readonly Hold[]) {
  const start = Date.parse(toOccurredAt(`${key}T00:00`));
  const end = start + DAY;
  return holds.filter((hold) => {
    let endsAt = visibleHoldEnd(hold);
    if (hold.status === "failed" && hold.firstRecordAt != null && hold.firstRecordAt > endsAt) {
      // A corrected failure date can move later than the original stop.
      const nextStart = holds.reduce((earliest, other) => other.id > hold.id ? Math.min(earliest, other.startedAt) : earliest, Infinity);
      endsAt = Math.min(hold.deadline, hold.firstRecordAt, nextStart);
    }
    // A start and a stamp can share the same millisecond. Keep that starting day visible.
    if (endsAt === hold.startedAt) return start <= endsAt && endsAt < end;
    return hold.startedAt < end && endsAt > start;
  });
}

export function isHoldActive(hold: Hold, now: number) {
  return hold.status === "active" && hold.deadline > now;
}

export function failedHoldDays(holds: readonly Hold[]) {
  const dates = new Set<string>();
  for (const hold of holds) {
    if (hold.status === "failed" && hold.firstRecordAt != null) {
      dates.add(dateKey(new Date(hold.firstRecordAt)));
    }
  }
  return dates;
}

export const holdFailureLabel = "おあずけ終了（失敗）";

export function calendarHoldLabel(holds: readonly Hold[], now: number) {
  if (holds.some((hold) => isHoldActive(hold, now))) return "おあずけ期間（進行中）";
  if (holds.length) return "おあずけ期間（終了済み）";
  return "";
}
