import type { UrgeItem } from "./types";

export function dailyUrgeAverage(urges: readonly UrgeItem[] | undefined) {
  if (!urges?.length) return;
  return (urges.reduce((sum, urge) => sum + urge.level, 0) / urges.length).toFixed(1);
}
