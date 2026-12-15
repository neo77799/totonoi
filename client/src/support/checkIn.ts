import type { Mood } from "../mascot/types";
import { dateKey, diffDays } from "../records/dates";
import type { RecordItem } from "../records/types";
import { remaining } from "./model";

type Visit = { text: string; mood: Mood };
type RecordTime = Pick<RecordItem, "occurredAt">;

export function visitHistory(records: readonly RecordTime[], now: number) {
  const today = dateKey(new Date(now));
  let count = 0;
  let latest = -Infinity;
  for (const record of records) {
    const time = Date.parse(record.occurredAt);
    if (!Number.isFinite(time) || time > now) continue;
    if (dateKey(new Date(time)) === today) count++;
    latest = Math.max(latest, time);
  }
  return { count, days: Number.isFinite(latest) ? diffDays(dateKey(new Date(latest)), today) : null };
}

export function checkIn(records: readonly RecordTime[] | undefined, now: number, deadline?: number): Visit {
  if (deadline != null && deadline > now) {
    return { text: `おあずけはあと${remaining(deadline - now)}。今日はプランだけ考えておこうか。`, mood: "normal" };
  }
  if (!records) return { text: "来てくれたね。", mood: "normal" };

  const { count, days } = visitHistory(records, now);
  if (count) return { text: `今日はもう${count}回ととのってるね。次は${count + 1}回目だね。`, mood: "happy" };
  if (days == null) return { text: "ここでは初めてだね。", mood: "happy" };
  if (days === 1) return { text: "昨日ぶりだね。", mood: "happy" };
  if (days >= 7) return { text: `おかえり。前から${days}日ぶりだね。ゆっくり考えていこう。`, mood: "happy" };
  return { text: `${days}日ぶりだね。ふふ、今日はどうしようか。`, mood: "shy" };
}
