const DAY_MS = 86_400_000;
const MAX_WEIGHT_GAP_MS = 14 * DAY_MS;

export function splitWeightTimeline<T extends { timestamp: number }>(points: readonly T[]): T[][] {
  const segments: T[][] = [];
  for (const point of points) {
    const segment = segments.at(-1);
    const previous = segment?.at(-1);
    if (!segment || !previous || point.timestamp - previous.timestamp > MAX_WEIGHT_GAP_MS) {
      segments.push([point]);
    } else {
      segment.push(point);
    }
  }
  return segments;
}
