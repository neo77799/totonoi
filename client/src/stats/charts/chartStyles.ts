export const chartMargin = { top: 24, right: 12, bottom: 0, left: 0 };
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
