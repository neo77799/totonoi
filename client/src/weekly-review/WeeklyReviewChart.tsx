import { Bar, CartesianGrid, ComposedChart, Line, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard, ChartViewport } from "../stats/charts/ChartCard";
import { axisTick, tooltipStyle } from "../stats/charts/chartStyles";
import type { WeeklyReviewChartData } from "./useWeeklyReviews";

const seriesColors = ["var(--action)", "var(--mint-deep)", "var(--flame-ink)", "var(--text)"];
const formatValue = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 6 });
const formatAxisValue = new Intl.NumberFormat("ja-JP", { notation: "compact", maximumFractionDigits: 1 });
const formatCount = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 0 });

const intentionStatuses: Record<number, { symbol: string; label: string; tone: string }> = {
  0: { symbol: "無", label: "記録なし", tone: "bg-[var(--surface-soft)]" },
  1: { symbol: "未", label: "未定", tone: "bg-[var(--surface-soft)]" },
  2: { symbol: "無", label: "予定なし", tone: "bg-[var(--surface-soft)]" },
  3: { symbol: "有", label: "予定あり", tone: "bg-[var(--selected)] text-[var(--selected-ink)]" },
  4: { symbol: "有", label: "記録あり", tone: "bg-[var(--mint-soft)] text-[var(--mint-deep)]" },
};
const missingIntentionStatus = { symbol: "—", label: "未記録", tone: "text-[var(--dim)]" };

function intentionStatus(values: (number | null | undefined)[], keys: readonly number[]) {
  const value = values.find((entry) => entry != null && keys.includes(entry));
  return value == null ? missingIntentionStatus : intentionStatuses[value] ?? missingIntentionStatus;
}

function IntentionChart({ chart }: { chart: WeeklyReviewChartData }) {
  const days = chart.labels.map((label, index) => {
    const values = chart.series.map(({ values }) => values[index]);
    return { label, plan: intentionStatus(values, [1, 2, 3]), actual: intentionStatus(values, [0, 4]) };
  });
  const table = { columns: ["曜日", "予定", "実際"], rows: days.map(({ label, plan, actual }) => [label, plan.label, actual.label]) };
  const diagram = [{ key: "plan", label: "予定" }, { key: "actual", label: "実際" }] as const;
  return (
    <ChartCard title={chart.title} table={table}>
      <div className="mt-3 grid gap-3" role="group" aria-label="曜日ごとの予定と実際">
        {diagram.map(({ key, label }) => (
          <div key={key}>
            <p className="mb-1 text-xs font-bold">{label}</p>
            <ul className="grid gap-1 text-center" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0,1fr))` }}>
              {days.map((day) => <li key={day.label} className="grid min-w-0 gap-1 text-xs">
                <span className="truncate text-[var(--dim)]">{day.label}</span>
                <span className={`rounded-md font-bold ${day[key].tone}`} title={day[key].label}>
                  <span aria-hidden="true">{day[key].symbol}</span><span className="sr-only">{day[key].label}</span>
                </span>
              </li>)}
            </ul>
          </div>
        ))}
        <p className="text-xs text-[var(--dim)]">有＝あり　無＝なし　未＝未定　—＝未記録</p>
      </div>
    </ChartCard>
  );
}

export function WeeklyReviewChart({ chart }: { chart: WeeklyReviewChartData }) {
  if (chart.id === "intention-days") return <IntentionChart chart={chart} />;
  const values = chart.series.flatMap((item) => item.values.filter((value) => value != null));
  const hasValues = values.length > 0;
  const isCount = chart.unit === "件" || chart.unit === "回";
  const tickCount = isCount ? Math.min(5, Math.max(1, ...values) + 1) : undefined;
  const formatTick = isCount ? formatCount : formatAxisValue;
  const valueLabel = (value: number) => `${formatValue.format(value)}${chart.unit ? ` ${chart.unit}` : ""}`;
  const data = chart.labels.map((label, index) => ({
    label,
    ...Object.fromEntries(chart.series.map(({ values }, seriesIndex) => [`series${seriesIndex}`, values[index] ?? null])),
  }));
  const table = {
    columns: ["項目", ...chart.series.map(({ label }) => label)],
    rows: chart.labels.map((label, index) => [
      label, ...chart.series.map(({ values }) => {
        const value = values[index];
        return value == null ? "未記録" : valueLabel(value);
      }),
    ]),
  };
  const domain = chart.domain && (chart.kind === "bar"
    ? [Math.min(0, chart.domain[0]), Math.max(0, chart.domain[1])] as [number, number] : chart.domain);

  return (
    <ChartCard title={chart.title} description={chart.unit ? `単位 ${chart.unit}` : undefined} table={hasValues ? table : undefined}>
      {hasValues ? (
        <>
          {chart.series.length > 1 && <ul aria-label="凡例" className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
            {chart.series.map(({ label }, index) => <li key={label} className="inline-flex min-w-0 items-center gap-1">
              <span className="size-2 shrink-0 rounded-full" aria-hidden="true" style={{ backgroundColor: seriesColors[index % seriesColors.length] }} />
              <span className="[overflow-wrap:anywhere]">{label}</span>
            </li>)}
          </ul>}
          <ChartViewport>
            {() => (
              <ComposedChart accessibilityLayer data={data} margin={{ top: 12, right: 10, bottom: 4, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 4" />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={14} />
                <YAxis width={39} tick={axisTick} tickLine={false} axisLine={false} domain={domain}
                  allowDecimals={!isCount} tickCount={tickCount} tickFormatter={(value: number) => formatTick.format(value)} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => typeof value === "number" ? valueLabel(value) : value} />
                {chart.series.map(({ label }, index) => {
                  const dataKey = `series${index}`;
                  const color = seriesColors[index % seriesColors.length];
                  return chart.kind === "bar"
                    ? <Bar key={dataKey} dataKey={dataKey} name={label} fill={color} radius={[3, 3, 0, 0]} maxBarSize={24} isAnimationActive={false} />
                    : <Line key={dataKey} dataKey={dataKey} name={label} type="linear"
                      stroke={chart.kind === "dot" ? "none" : color} strokeWidth={2}
                      strokeDasharray={index === 0 ? undefined : "4 3"} dot={{ r: 3.5, fill: color, stroke: "var(--surface)", strokeWidth: 1 }}
                      activeDot={{ r: 5, fill: color }} connectNulls={false} isAnimationActive={false} />;
                })}
              </ComposedChart>
            )}
          </ChartViewport>
        </>
      ) : <p className="mt-3 text-sm text-[var(--dim)]">この項目の記録はありません。</p>}
    </ChartCard>
  );
}
