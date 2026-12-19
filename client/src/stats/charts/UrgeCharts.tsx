import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from "recharts";
import { FlameIcon } from "../../components/markers";
import { URGE_LABELS } from "../../records/labels";
import type { Stats } from "../calculateStats";
import { dateKey, fmtShortDate, fmtTime } from "../../records/dates";
import type { UrgeItem } from "../../records/types";
import { dailyUrgePoints, graphRange } from "../reviewData";
import { RankTimeline } from "./RankTimeline";
import { ChartCard, ChartViewport } from "./ChartCard";
import { axisTick, chartMargin, tooltipStyle, valueLabel } from "./chartStyles";

const levelTicks = [1, 2, 3, 4, 5];

export function UrgeCharts({ urges, today, stats, startDate, showPast }: {
  urges: readonly UrgeItem[]; today: string; stats: Stats; startDate: string | null; showPast: boolean;
}) {
  const range = useMemo(() => {
    const recent = graphRange(today, 30);
    return startDate && !showPast
      ? { ...recent, start: Math.max(recent.start, Date.parse(`${startDate}T00:00:00+09:00`)) }
      : recent;
  }, [today, startDate, showPast]);
  const points = useMemo(() => dailyUrgePoints(urges, range), [urges, range]);
  const hasBlankData = stats.blankVsUrge.some((bucket) => bucket.count > 0);

  return (
    <>
      <h2 className="pt-2 text-base font-bold">ほてほて</h2>
      <RankTimeline
        title="ほてほて度の推移" icon={<FlameIcon size={20} />}
        description={`直近30日の日平均・記録 ${points.length}日${showPast ? "（過去の記録を含む）" : ""}`}
        points={points} range={range} color="var(--flame-deep)"
        formatTime={(time) => fmtShortDate(dateKey(new Date(time)))}
        formatValue={(point) => "日平均 Lv" + point.value.toFixed(1) + "（" + point.entries.length + "件）"}
        selectedDetails={(point) => (
          <details key={point.id} className="mt-2 border-t border-[var(--border)]">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">この日の記録</summary>
            <ul className="grid gap-1 pb-2 text-sm tabular-nums">
              {point.entries.map(({ id, occurredAt, level }) => (
                <li key={id} className="flex flex-wrap justify-between gap-x-2">
                  <time dateTime={occurredAt}>{fmtTime(occurredAt)}</time>
                  <span>Lv{level}（{URGE_LABELS[level]}）</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      />

      <ChartCard
        title="ブランクとほてほて度の関係"
        description={startDate ? "集計の開始日以降" : "全期間"}
        table={hasBlankData ? {
          columns: ["ブランク", "平均Lv", "記録数"],
          rows: stats.blankVsUrge.map((bucket) => [bucket.label, bucket.avgLevel ?? "—", bucket.count]),
        } : undefined}
      >
        {hasBlankData ? (
          <ChartViewport>
            {() => (
              <BarChart accessibilityLayer data={stats.blankVsUrge} margin={chartMargin}>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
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
        description={startDate ? "集計の開始日以降" : "全期間"}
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
                <CartesianGrid stroke="var(--chart-grid)" horizontal={false} />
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
