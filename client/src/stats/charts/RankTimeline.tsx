import { useState, type ReactNode } from "react";
import { CartesianGrid, Scatter, ScatterChart, XAxis, YAxis } from "recharts";
import { dateKey } from "../../records/dates";
import { formatSupportDate } from "../../support/model";
import { ratingLevels, type GraphPoint, type Range } from "../reviewData";
import { ChartCard, ChartViewport } from "./ChartCard";
import { axisTick, chartMargin, rankDateTick, rankTimeTicks } from "./chartStyles";

export function RankTimeline<Point extends GraphPoint>({ title, icon, points, description, range, color, labels,
  formatTime = formatSupportDate, formatValue, selectedDetails, singleAsCard = false }: {
  title: string;
  icon?: ReactNode;
  points: Point[];
  description: string;
  range: Range;
  color: string;
  labels?: readonly string[];
  formatTime?: (time: number) => string;
  formatValue?: (point: Point) => string;
  selectedDetails?: (point: Point) => ReactNode;
  singleAsCard?: boolean;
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
  const describe = formatValue ?? (({ value }: Point) => labels?.[value - 1] ? `${value}（${labels[value - 1]}）` : String(value));
  const selectAt = (index: number) => setChosen(ordered[index]?.id);

  return (
    <ChartCard title={<>{icon}{title}</>} description={description}
      table={active && !(singleAsCard && ordered.length === 1) ? { columns: ["記録日", title], rows: ordered.map((point) => [formatTime(point.time), describe(point)]) } : undefined}>
      {!active ? <p className="py-5 text-sm text-[var(--dim)]">この期間に入力された値はありません。</p> : singleAsCard && ordered.length === 1 ? (
        <p className="mt-3 rounded-2xl bg-[var(--surface-soft)] p-3 text-sm">
          <span className="block text-[var(--dim)]">{formatTime(active.time)}</span><strong>{describe(active)}</strong>
        </p>
      ) : (
        <>
          <ChartViewport>
            {(width) => (
              <ScatterChart margin={chartMargin} aria-label={title}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 4" vertical={false} />
                <XAxis type="number" dataKey="time" domain={[start, range.end]} ticks={rankTimeTicks(start, range.end, width)}
                  allowDataOverflow tickFormatter={rankDateTick} tick={axisTick} minTickGap={7} />
                <YAxis type="number" dataKey="value" domain={[0.65, 5.35]} allowDataOverflow ticks={[...ratingLevels]} width={23} tick={axisTick} />
                <Scatter data={ordered} isAnimationActive={false}
                  shape={({ cx, cy, payload }: { cx?: number; cy?: number; payload?: Point }) => {
                    if (cx == null || cy == null || !payload) return <g />;
                    const { id, time } = payload;
                    const selected = id === active.id;
                    const select = () => setChosen(id);
                    return (
                      <g role="button" tabIndex={0} aria-label={`${formatTime(time)} ${title} ${describe(payload)}`}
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
              <span className="block text-[var(--dim)]">{formatTime(active.time)}</span>
              <span className="block font-bold">{describe(active)} <span className="font-normal text-[var(--dim)]">（{activeIndex + 1}/{ordered.length}）</span></span>
            </p>
            <button type="button" aria-label={`${title}の次の記録`} disabled={activeIndex + 1 === ordered.length} onClick={() => selectAt(activeIndex + 1)}
              className="min-h-10 min-w-10 rounded-xl font-bold disabled:opacity-30">›</button>
          </div>
          {selectedDetails?.(active)}
        </>
      )}
    </ChartCard>
  );
}
