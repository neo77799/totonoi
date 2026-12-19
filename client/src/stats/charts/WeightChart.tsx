import { useState } from "react";
import { CartesianGrid, LabelList, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import type { ChartData } from "../useChartData";
import { splitWeightTimeline } from "../weightTimeline";
import { ChartCard, ChartViewport } from "./ChartCard";
import { axisTick, chartMargin, tooltipStyle, valueLabel } from "./chartStyles";

const dayMs = 86400000;
const tickDate = new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" });
const compactWeight = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 1 });

function weightAxis(points: ChartData["weightChart"]) {
  let minimum = Infinity;
  let maximum = -Infinity;
  for (const { kg } of points) {
    minimum = Math.min(minimum, kg);
    maximum = Math.max(maximum, kg);
  }
  const padding = Math.max(0.35, (maximum - minimum) * 0.12);
  const estimate = (maximum - minimum + 2 * padding) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(estimate));
  const interval = ([1, 2, 5, 10].find((step) => step * magnitude >= estimate) ?? 10) * magnitude;
  const first = Math.max(0, Math.floor((minimum - padding) / interval));
  const last = Math.ceil((maximum + padding) / interval);
  const valueAt = (step: number) => Number((step * interval).toFixed(1));
  const ticks = Array.from({ length: last - first + 1 }, (_, index) => valueAt(first + index));
  const domain: [number, number] = [valueAt(first), valueAt(last)];
  return { ticks, domain };
}

export function WeightChart({ weightChart: allWeights, today }: { weightChart: ChartData["weightChart"]; today: string }) {
  const [period, setPeriod] = useState<"recent" | "all">("recent");
  const end = Date.parse(today);
  const weightChart = allWeights.filter(({ timestamp }) =>
    timestamp <= end && (period === "all" || timestamp >= end - 89 * dayMs));
  const plot = splitWeightTimeline(weightChart).flatMap((segment, index, segments) => {
    const previous = segments[index - 1]?.at(-1);
    const firstPoint = segment[0];
    return previous && firstPoint
      ? [{ timestamp: (previous.timestamp + firstPoint.timestamp) / 2, kg: null }, ...segment]
      : segment;
  });
  const first = weightChart[0];
  const latest = weightChart.at(-1);
  const latestOverall = allWeights.filter(({ timestamp }) => timestamp <= end).at(-1);
  const daySpan = first && latest ? (latest.timestamp - first.timestamp) / dayMs : 0;
  const axis = latest ? weightAxis(weightChart) : undefined;
  const daySpacing = weightChart.reduce((min, point, index) => {
    const previous = weightChart[index - 1];
    return previous ? Math.min(min, (point.timestamp - previous.timestamp) / dayMs) : min;
  }, Infinity);

  return (
    <ChartCard
      title="体重の推移"
      table={weightChart.length > 0 ? {
        columns: ["記録日", "体重（kg）"],
        rows: weightChart.map(({ date, kg }) => [date, kg]),
      } : undefined}
    >
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="体重の表示期間">
        {([["recent", "直近90日"], ["all", "全期間"]] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)}
            className="min-h-11 rounded-xl bg-[var(--surface-soft)] px-3 text-xs font-bold aria-pressed:ring-2 aria-pressed:ring-[var(--focus)]">
            {label}
          </button>
        ))}
      </div>
      {latestOverall && (
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-sm text-[var(--dim)]">
          最新 <strong className="text-2xl text-[var(--text)] tabular-nums">{latestOverall.kg} <span className="text-sm">kg</span></strong>
          <time dateTime={latestOverall.date}>{fullDate.format(latestOverall.timestamp)}</time>
        </p>
      )}
      {axis && first && latest ? (
        <ChartViewport>
          {(width) => {
            const tickCount = Math.min(daySpan + 1, width < 400 ? 4 : 6);
            const ticks = weightChart.length <= tickCount ? weightChart.map(({ timestamp }) => timestamp)
              : Array.from({ length: tickCount }, (_, index) =>
                first.timestamp + Math.round(index * daySpan / (tickCount - 1)) * dayMs,
              );
            const spacing = (width - 100) * daySpacing / daySpan;

            return (
              <LineChart accessibilityLayer data={plot} margin={chartMargin}>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="timestamp"
                  type="number"
                  domain={daySpan ? [first.timestamp, latest.timestamp] : [first.timestamp - dayMs, latest.timestamp + dayMs]}
                  allowDataOverflow
                  ticks={ticks}
                  tickFormatter={(timestamp: number) => tickDate.format(timestamp)}
                  tick={axisTick}
                  padding={{ left: 12, right: 12 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={12}
                  interval="preserveStartEnd"
                />
                <YAxis
                  width={48}
                    domain={axis.domain}
                    ticks={axis.ticks}
                    allowDataOverflow
                    interval={0}
                  tickFormatter={(value: number) => compactWeight.format(value)}
                  tick={axisTick}
                  axisLine={false}
                  tickLine={false}
                  unit="kg"
                />
                <Tooltip
                  trigger="click"
                  labelFormatter={(timestamp: number) => fullDate.format(timestamp)}
                  formatter={(value) => String(value) + " kg"}
                  itemStyle={{ color: "var(--text)" }} contentStyle={tooltipStyle}
                />
                <Line
                  type="linear"
                  dataKey="kg"
                  name="体重"
                  stroke="var(--mint-deep)"
                  strokeWidth={2.5}
                  connectNulls={false}
                  dot={{ r: spacing >= 14 || !daySpan ? 3 : 2, fill: "var(--mint-deep)" }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                >
                  {spacing >= 38 && <LabelList dataKey="kg" position="top" formatter={(value: number) => compactWeight.format(value)} style={valueLabel} />}
                </Line>
              </LineChart>
            );
          }}
        </ChartViewport>
      ) : (
        <p className="py-4 text-center text-sm text-[var(--dim)]">
          {latestOverall ? "この期間に体重の記録はありません。" : "体重を記録すると、ここに推移が出ます。"}
        </p>
      )}
    </ChartCard>
  );
}
