import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { FlameIcon } from "../../components/markers";
import { URGE_LABELS } from "../../records/labels";
import type { Stats } from "../calculateStats";
import type { ChartData } from "../useChartData";
import { ChartCard, ChartViewport } from "./ChartCard";
import { axisTick, chartMargin, labelsFit, shortDateTick, tooltipStyle, valueLabel } from "./chartStyles";

const levelTicks = [1, 2, 3, 4, 5];

export function UrgeCharts({ urgeChart, stats }: { urgeChart: ChartData["urgeChart"]; stats: Stats }) {
  const hasBlankData = stats.blankVsUrge.some((bucket) => bucket.count > 0);

  return (
    <>
      <h2 className="pt-2 text-base font-bold">ほてほて</h2>
      <ChartCard
        title={<><FlameIcon size={20} />ほてほて度の推移</>}
        description="直近20回（Lv1〜5）"
        table={urgeChart.length > 0 ? {
          columns: ["日付", "ほてほて度"],
          rows: urgeChart.map(({ label, level }) => [label, "Lv" + level + "（" + (URGE_LABELS[level] ?? "") + "）"]),
        } : undefined}
      >
        {urgeChart.length === 0 ? (
          <p className="py-4 text-center text-sm text-[var(--dim)]">ホームの「今ほてほてしてる」から記録すると、ここに推移が出ます。</p>
        ) : (
          <ChartViewport>
            {(width) => (
              <LineChart accessibilityLayer data={urgeChart} margin={chartMargin}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={axisTick} tickFormatter={shortDateTick} padding={{ left: 12, right: 12 }} axisLine={false} tickLine={false} minTickGap={12} interval="preserveStartEnd" />
                <YAxis width={26} domain={[1, 5]} ticks={levelTicks} tick={axisTick} axisLine={false} tickLine={false} />
                <Tooltip
                  trigger="click"
                  formatter={(value) => "Lv" + value + "（" + (URGE_LABELS[Number(value)] ?? "") + "）"}
                  itemStyle={{ color: "var(--text)" }} contentStyle={tooltipStyle}
                />
                <Line
                  type="linear"
                  dataKey="level"
                  name="ほてほて度"
                  stroke="var(--flame)"
                  strokeWidth={2.5}
                  dot={urgeChart.length === 1 || labelsFit(width, urgeChart.length, 11) ? { r: 3, fill: "var(--flame)" } : false}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                >
                  {labelsFit(width, urgeChart.length, 21) && <LabelList dataKey="level" position="top" style={valueLabel} />}
                </Line>
              </LineChart>
            )}
          </ChartViewport>
        )}
      </ChartCard>

      <ChartCard
        title="ブランクとほてほて度の関係"
        table={hasBlankData ? {
          columns: ["ブランク", "平均Lv", "記録数"],
          rows: stats.blankVsUrge.map((bucket) => [bucket.label, bucket.avgLevel ?? "—", bucket.count]),
        } : undefined}
      >
        {hasBlankData ? (
          <ChartViewport>
            {() => (
              <BarChart accessibilityLayer data={stats.blankVsUrge} margin={chartMargin}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={0} />
                <YAxis width={30} domain={[0, 5]} ticks={levelTicks} tick={axisTick} axisLine={false} tickLine={false} />
                <Tooltip
                  trigger="click"
                  cursor={{ fill: "var(--surface-soft)" }}
                  filterNull={false}
                  formatter={(value, _name, item) => item.payload?.count ? "Lv" + value + "（" + item.payload.count + "件）" : "記録なし"}
                  itemStyle={{ color: "var(--text)" }} contentStyle={tooltipStyle}
                />
                <Bar dataKey="avgLevel" name="平均" fill="var(--flame)" radius={[5, 5, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                  <LabelList dataKey="avgLevelLabel" position="top" formatter={(value: string) => value === "記録なし" ? "" : value} style={valueLabel} />
                </Bar>
              </BarChart>
            )}
          </ChartViewport>
        ) : (
          <p className="py-4 text-center text-sm text-[var(--dim)]">ととのい記録のあとにほてほてを記録すると、ここに関係が出ます。</p>
        )}
      </ChartCard>

      <ChartCard
        title="ほてほてから、ととのうまで"
        table={stats.waitCount > 0 ? {
          columns: ["待ち時間", "回数"],
          rows: stats.waitBuckets.map(({ label, count }) => [label, count]),
        } : undefined}
      >
        {stats.waitCount === 0 ? (
          <p className="py-4 text-center text-sm text-[var(--dim)]">ほてほてのあとにととのうと、ここに待ち時間が出ます。</p>
        ) : (
          <ChartViewport>
            {() => (
              <BarChart accessibilityLayer layout="vertical" data={stats.waitBuckets} margin={{ ...chartMargin, top: 8, right: 32 }}>
                <CartesianGrid stroke="var(--border)" horizontal={false} />
                <XAxis type="number" unit="回" allowDecimals={false} domain={[0, "dataMax"]} tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis type="category" width={80} dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={0} />
                <Tooltip trigger="click" cursor={{ fill: "var(--surface-soft)" }} formatter={(value) => String(value) + "回"} itemStyle={{ color: "var(--text)" }} contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="回数" fill="var(--accent)" radius={[0, 5, 5, 0]} maxBarSize={24} isAnimationActive={false}>
                  <LabelList dataKey="count" position="right" style={valueLabel} />
                </Bar>
              </BarChart>
            )}
          </ChartViewport>
        )}
      </ChartCard>
    </>
  );
}
