import { dateKey } from "../../records/dates";
import { dayMs } from "../reviewData";

export const chartMargin = { top: 28, right: 12, bottom: 0, left: 0 };
export const axisTick = { fontSize: 11, fill: "var(--dim)" };
export const valueLabel = { fontSize: 11, fill: "var(--text)", fontWeight: 700 };
export const tooltipStyle = {
  borderRadius: 16,
  border: "1px solid var(--border)",
  background: "var(--surface)",
  color: "var(--text)",
};

export function labelsFit(width: number, points: number, labelWidth: number, inset = 76) {
  return width - inset >= points * labelWidth;
}

export function shortDateTick(label: string) {
  return label.replace("月", "/").replace("日", "");
}
export const rankDateTick = (time: number) => dateKey(new Date(time)).slice(5).replace("-", "/");

export function rankTimeTicks(start: number, end: number, width: number) {
  const days = Math.round((end - start) / dayMs);
  const max = width < 350 ? 3 : 5;
  return Array.from({ length: Math.min(max, days) }, (_, index) => {
    const offset = days <= max ? index : Math.round(index * (days - 1) / (max - 1));
    return start + (offset + 0.5) * dayMs;
  });
}
