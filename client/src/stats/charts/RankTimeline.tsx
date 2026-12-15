import { useState } from "react";
import { CartesianGrid, Scatter, ScatterChart, XAxis, YAxis } from "recharts";
import { dateKey } from "../../records/dates";
import { formatSupportDate } from "../../support/model";
import { dayMs, type GraphPoint, type Range } from "../reviewData";
import { ChartCard, ChartViewport } from "./ChartCard";
import { axisTick, chartMargin } from "./chartStyles";

function timeTicks(start: number, end: number, width: number) {
  const days = Math.round((end - start) / dayMs);
  const max = width < 350 ? 3 : 5;
  return Array.from({ length: Math.min(max, days) }, (_, index) => {
    const offset = days <= max ? index : Math.round(index * (days - 1) / (max - 1));
    return start + (offset + 0.5) * dayMs;
  });
}

const dateTick = (time: number) => dateKey(new Date(time)).slice(5).replace("-", "/");
const ranks = [1, 2, 3, 4, 5];

type DotProps = { cx?: number; cy?: number; payload?: GraphPoint };

export function RankTimeline({ title, points, total, range, color, labels }: {
  title: string;
  points: GraphPoint[];
  total: number;
  range: Range;
  color: string;
  labels?: readonly string[];
}) {
  const [chosen, setChosen] = useState<GraphPoint["id"]>();
  const ordered = [...points].sort((a, b) => a.time - b.time);
  const chosenIndex = ordered.findIndex((point) => point.id === chosen);
  const activeIndex = chosenIndex === -1 ? ordered.length - 1 : chosenIndex;
  const active = ordered[activeIndex];
  const earliest = ordered[0];
  const start = Number.isFinite(range.start) || !earliest
    ? range.start
    : Date.parse(`${dateKey(new Date(earliest.time))}T00:00:00+09:00`);
  const describe = (value: number) => labels?.[value - 1] ? `${value}（${labels[value - 1]}）` : String(value);
  const selectAt = (index: number) => setChosen(ordered[index]?.id);

  return (
    <ChartCard title={title} description={`入力 ${points.length}件 / 全 ${total}件`}
      table={ordered.length ? { columns: ["日付・時刻", title], rows: ordered.map(({ time, value }) => [formatSupportDate(time), describe(value)]) } : undefined}>
      {!active ? <p className="py-5 text-sm text-[var(--dim)]">この期間に入力された値はありません。</p> : (
        <>
          <ChartViewport>
            {(width) => (
              <ScatterChart margin={chartMargin} aria-label={title}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" vertical={false} />
                <XAxis type="number" dataKey="time" domain={[start, range.end]} ticks={timeTicks(start, range.end, width)}
                  allowDataOverflow tickFormatter={dateTick} tick={axisTick} minTickGap={7} />
                <YAxis type="number" dataKey="value" domain={[0.65, 5.35]} allowDataOverflow ticks={ranks} width={23} tick={axisTick} />
                <Scatter data={ordered} isAnimationActive={false}
                  shape={({ cx, cy, payload }: DotProps) => {
                    if (cx == null || cy == null || !payload) return <g />;
                    const { id, time, value } = payload;
                    const selected = id === active.id;
                    const select = () => setChosen(id);
                    return (
                      <g role="button" tabIndex={0} aria-label={`${formatSupportDate(time)} ${title} ${describe(value)}`}
                        aria-pressed={selected} className="cursor-pointer" onFocus={select} onClick={select}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") { event.preventDefault(); select(); }
                        }}>
                        <circle cx={cx} cy={cy} r={11} fill="transparent" />
                        <circle cx={cx} cy={cy} r={selected ? 5 : 3.5} fill={color}
                          stroke={selected ? "var(--text)" : "var(--surface)"} strokeWidth={selected ? 1.5 : 1} pointerEvents="none" />
                      </g>
                    );
                  }} />
              </ScatterChart>
            )}
          </ChartViewport>
          <div className="mt-1 flex min-h-12 items-center justify-between gap-2 rounded-2xl bg-[var(--surface-soft)] px-2 py-1">
            <button type="button" aria-label={`${title}の前の記録`} disabled={activeIndex === 0} onClick={() => selectAt(activeIndex - 1)}
              className="min-h-10 min-w-10 rounded-xl font-bold disabled:opacity-30">‹</button>
            <p className="min-w-0 text-center text-xs tabular-nums" aria-live="polite">
              <span className="block text-[var(--dim)]">{formatSupportDate(active.time)}</span>
              <span className="block font-bold">{describe(active.value)} <span className="font-normal text-[var(--dim)]">（{activeIndex + 1}/{ordered.length}）</span></span>
            </p>
            <button type="button" aria-label={`${title}の次の記録`} disabled={activeIndex + 1 === ordered.length} onClick={() => selectAt(activeIndex + 1)}
              className="min-h-10 min-w-10 rounded-xl font-bold disabled:opacity-30">›</button>
          </div>
        </>
      )}
    </ChartCard>
  );
}
