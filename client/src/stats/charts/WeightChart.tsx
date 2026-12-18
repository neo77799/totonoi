import { CartesianGrid, LabelList, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import type { ChartData } from "../useChartData";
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

export function WeightChart({ weightChart }: { weightChart: ChartData["weightChart"] }) {
  const first = weightChart[0];
  const latest = weightChart.at(-1);
  const daySpan = first && latest ? (latest.timestamp - first.timestamp) / dayMs : 0;
  const axis = daySpan > 0 ? weightAxis(weightChart) : undefined;
  const daySpacing = weightChart.reduce((min, point, index) => {
    const previous = weightChart[index - 1];
    return previous ? Math.min(min, (point.timestamp - previous.timestamp) / dayMs) : min;
  }, Infinity);

  return (
    <ChartCard
      title="体重の推移"
      description="全期間"
      table={weightChart.length > 0 ? {
        columns: ["記録日", "体重（kg）"],
        rows: weightChart.map(({ date, kg }) => [date, kg]),
      } : undefined}
    >
      {latest && (
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-sm text-[var(--dim)]">
          最新 <strong className="text-2xl text-[var(--text)] tabular-nums">{latest.kg} <span className="text-sm">kg</span></strong>
          <time dateTime={latest.date}>{fullDate.format(latest.timestamp)}</time>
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
              <LineChart accessibilityLayer data={weightChart} margin={chartMargin}>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="timestamp"
                  type="number"
                  domain={[first.timestamp, latest.timestamp]}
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
  );
}
