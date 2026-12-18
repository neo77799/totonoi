import { fmtDate } from "../records/dates";
import type { Hold } from "../support/model";
import { calendarHoldLabel, holdFailureLabel } from "./holdPeriods";

export type CalendarDay = {
  date: string;
  count: number;
  weight?: number;
  urgeAverage?: string;
  holds: readonly Hold[];
  failed: boolean;
};

export function calendarDayLabel(day: CalendarDay, isToday: boolean, now: number) {
  return [
    fmtDate(day.date),
    isToday && "今日",
    day.count > 0 && `ととのい ${day.count}回`,
    day.weight !== undefined && `体重 ${day.weight}キログラム`,
    day.urgeAverage !== undefined && `ほてほて平均 レベル${day.urgeAverage}`,
    calendarHoldLabel(day.holds, now),
    day.failed && holdFailureLabel,
  ].filter(Boolean).join("、");
}
