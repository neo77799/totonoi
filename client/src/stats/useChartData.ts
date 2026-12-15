import { useMemo } from "react";
import { dateKey, fmtShortDate, pad } from "../records/dates";
import type { RecordItem, UrgeItem, WeightItem } from "../records/types";

export function useChartData(records: RecordItem[], urges: UrgeItem[], weights: WeightItem[], today: string) {
  const monthChart = useMemo(() => {
    const out: { label: string; count: number; urgeCount: number; current: boolean }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - i, 1);
      const prefix = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      out.push({
        label: `${d.getMonth() + 1}月`,
        count: records.filter((r) => dateKey(new Date(r.occurredAt)).startsWith(prefix)).length,
        urgeCount: urges.filter((u) => dateKey(new Date(u.occurredAt)).startsWith(prefix)).length,
        current: i === 0,
      });
    }
    return out;
  }, [records, urges, today]);

  const urgeChart = useMemo(
    () =>
      urges.slice(-20).map((u) => ({
        label: fmtShortDate(dateKey(new Date(u.occurredAt))),
        level: u.level,
      })),
    [urges],
  );

  const weightChart = useMemo(
    () => weights.map(({ date, kg }) => ({ date, timestamp: Date.parse(date), kg }))
      .filter(({ timestamp, kg }) => Number.isFinite(timestamp) && Number.isFinite(kg))
      .sort((a, b) => a.timestamp - b.timestamp),
    [weights],
  );

  return { monthChart, urgeChart, weightChart };
}

export type ChartData = ReturnType<typeof useChartData>;
