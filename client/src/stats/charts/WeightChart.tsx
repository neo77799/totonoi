import { CartesianGrid, LabelList, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import type { ChartData } from "../useChartData";
import { ChartCard, ChartViewport } from "./ChartCard";
import { axisTick, chartMargin, tooltipStyle, valueLabel } from "./chartStyles";

const dayMs = 86400000;
const tickDate = new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" });
const compactWeight = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 1 });

export function WeightChart({ weightChart }: { weightChart: ChartData["weightChart"] }) {
  const plot = weightChart.filter(({ timestamp }) => Number.isFinite(timestamp));
  const first = plot[0];
  const latest = plot.at(-1);
  const daySpan = first && latest ? (latest.timestamp - first.timestamp) / dayMs : 0;
  const daySpacing = plot.reduce((min, point, index) => {
    const previous = plot[index - 1];
    return previous ? Math.min(min, (point.timestamp - previous.timestamp) / dayMs) : min;
  }, Infinity);

  return (
    <>
      <h2 className="pt-2 text-base font-bold">からだ</h2>
      <ChartCard
        title="体重の推移"
        table={weightChart.length > 0 ? {
          columns: ["記録日", "体重（kg）"],
          rows: weightChart.map(({ date, kg }) => [date, kg]),
        } : undefined}
      >
        {latest && (
          <p className="mt-1 flex items-baseline gap-2 text-sm text-[var(--dim)]">
            最新 <strong className="text-lg text-[var(--text)] tabular-nums">{latest.kg} kg</strong>
          </p>
        )}
        {daySpan > 0 && first && latest ? (
          <ChartViewport>
            {(width) => {
              const tickCount = Math.min(daySpan + 1, width < 400 ? 4 : 6);
              const ticks = Array.from({ length: tickCount }, (_, index) =>
                first.timestamp + Math.round(index * daySpan / (tickCount - 1)) * dayMs,
              );
              const spacing = (width - 100) * daySpacing / daySpan;

              return (
                <LineChart accessibilityLayer data={plot} margin={chartMargin}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="timestamp"
                    type="number"
                    domain={[first.timestamp, latest.timestamp]}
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
                    domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]}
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
                    dot={spacing >= 14 ? { r: 3, fill: "var(--mint-deep)" } : false}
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
            {latest ? "もう1日分記録するとグラフになります。" : "体重を記録すると、ここに推移が出ます。"}
          </p>
        )}
      </ChartCard>
    </>
  );
}
