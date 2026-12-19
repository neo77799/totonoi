import { Bar, BarChart, CartesianGrid, Cell, LabelList, Tooltip, XAxis, YAxis } from "recharts";
import type { Stats } from "../calculateStats";
import type { ChartData } from "../useChartData";
import { ChartCard, ChartViewport } from "./ChartCard";
import { axisTick, chartMargin, labelsFit, shortDateTick, tooltipStyle, valueLabel } from "./chartStyles";

const monthlyAxisWidth = 40;

export function RhythmCharts({ monthChart, gaps, startDate, showPast }: {
  monthChart: ChartData["monthChart"]; gaps: Stats["gaps"]; startDate: string | null; showPast: boolean;
}) {
  const recentGaps = gaps.slice(-12);

  return (
    <>
      <h2 className="pt-2 text-base font-bold">リズム</h2>
      <ChartCard
        title="月ごとの記録件数"
        description={startDate && !showPast ? `直近6か月・${startDate.replaceAll("-", "/")}以降`
          : showPast ? "直近6か月・過去の記録を含む" : "直近6か月（今月は途中まで）"}
        table={{
          columns: ["月", "ととのい（件）", "ほてほて（件）"],
          rows: monthChart.map((month) => [month.label, month.count, month.urgeCount]),
        }}
      >
        <ul aria-label="凡例" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold">
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-sm bg-[var(--accent)]" />ととのい</li>
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-sm bg-[var(--flame)]" />ほてほて</li>
        </ul>
        <ChartViewport>
          {(width) => (
            <BarChart accessibilityLayer data={monthChart} margin={chartMargin} barGap={3}>
              <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
              <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={0} />
              <YAxis width={monthlyAxisWidth} unit="回" allowDecimals={false} domain={[0, (max: number) => Math.max(1, max)]} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip trigger="click" cursor={{ fill: "var(--surface-soft)" }} formatter={(value) => String(value) + "回"} itemStyle={{ color: "var(--text)" }} contentStyle={tooltipStyle} />
              <Bar dataKey="count" name="ととのい" radius={[5, 5, 0, 0]} maxBarSize={24} fill="var(--accent)" isAnimationActive={false}>
                {monthChart.map((entry) => <Cell key={entry.label} fill={entry.current ? "var(--accent)" : "var(--chart-soft)"} />)}
                {labelsFit(width, monthChart.length * 2, 16, monthlyAxisWidth + chartMargin.right) && (
                  <LabelList dataKey="count" position="top" formatter={(value: number) => value === 0 ? "" : value} style={valueLabel} />
                )}
              </Bar>
              <Bar dataKey="urgeCount" name="ほてほて" radius={[5, 5, 0, 0]} maxBarSize={24} fill="var(--flame)" isAnimationActive={false}>
                {monthChart.map((entry) => <Cell key={entry.label} fill={entry.current ? "var(--flame)" : "var(--chart-flame-soft)"} />)}
                {labelsFit(width, monthChart.length * 2, 16, monthlyAxisWidth + chartMargin.right) && (
                  <LabelList dataKey="urgeCount" position="top" formatter={(value: number) => value === 0 ? "" : value} style={valueLabel} />
                )}
              </Bar>
            </BarChart>
          )}
        </ChartViewport>
      </ChartCard>

      <ChartCard
        title="ブランクの推移"
        description="前回から空いた日数（直近12回分）"
        table={recentGaps.length > 0 ? {
          columns: ["記録日", "ブランク（日）"],
          rows: recentGaps.map((gap) => [gap.label, gap.days]),
        } : undefined}
      >
        {recentGaps.length === 0 ? (
          <p className="py-4 text-center text-sm text-[var(--dim)]">記録が2日分たまると、ここに間隔が出ます。</p>
        ) : (
          <ChartViewport>
            {(width) => (
              <BarChart accessibilityLayer data={recentGaps} margin={chartMargin}>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="label" tick={axisTick} tickFormatter={shortDateTick} axisLine={false} tickLine={false} minTickGap={12} interval="preserveStartEnd" />
                <YAxis width={38} unit="日" allowDecimals={false} domain={[0, "dataMax"]} tick={axisTick} axisLine={false} tickLine={false} />
                <Tooltip trigger="click" cursor={{ fill: "var(--surface-soft)" }} formatter={(value) => String(value) + "日"} itemStyle={{ color: "var(--text)" }} contentStyle={tooltipStyle} />
                <Bar dataKey="days" name="ブランク" fill="var(--mint)" radius={[5, 5, 0, 0]} maxBarSize={30} isAnimationActive={false}>
                  {labelsFit(width, recentGaps.length, 22) && <LabelList dataKey="days" position="top" style={valueLabel} />}
                </Bar>
              </BarChart>
            )}
          </ChartViewport>
        )}
      </ChartCard>
    </>
  );
}
