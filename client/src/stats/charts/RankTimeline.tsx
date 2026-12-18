import { useMemo, useState, type ReactNode } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { dateKey } from "../../records/dates";
import { formatSupportDate } from "../../support/model";
import { dayMs, ratingLevels, type GraphPoint, type Range } from "../reviewData";
import { ChartCard, ChartViewport } from "./ChartCard";
import { axisTick, chartMargin, rankDateTick, rankTimeTicks } from "./chartStyles";

function seriesWithGaps<Point extends GraphPoint>(ordered: readonly Point[]) {
  const series: (Point | { time: number; value: null })[] = [];
  let previousTime: number | undefined;
  let previousDay: number | undefined;
  for (const point of ordered) {
    const day = Date.parse(dateKey(new Date(point.time)));
    if (previousTime !== undefined && previousDay !== undefined && day - previousDay > dayMs) {
      series.push({ time: (previousTime + point.time) / 2, value: null });
    }
    series.push(point);
    previousTime = point.time;
    previousDay = day;
  }
  return series;
}

export function RankTimeline<Point extends GraphPoint>({ title, icon, points, description, range, color, labels,
  formatTime = formatSupportDate, formatValue, selectedDetails, overview }: {
  title: string;
  icon?: ReactNode;
  points: readonly Point[];
  description: string;
  range: Range;
  color: string;
  labels?: readonly string[];
  formatTime?: (time: number) => string;
  formatValue?: (point: Point) => string;
  selectedDetails?: (point: Point) => ReactNode;
  overview?: ReactNode;
}) {
  const [chosen, setChosen] = useState<GraphPoint["id"]>();
  const [timelineOpen, setTimelineOpen] = useState(false);
  const ordered = useMemo(() => [...points].sort((a, b) => a.time - b.time), [points]);
  const series = useMemo(() => seriesWithGaps(ordered), [ordered]);
  const chosenIndex = ordered.findIndex((point) => point.id === chosen);
  const activeIndex = chosenIndex === -1 ? ordered.length - 1 : chosenIndex;
  const active = ordered[activeIndex];
  const latest = ordered.at(-1);
  const earliest = ordered[0];
  const start = Number.isFinite(range.start) || !earliest
    ? range.start
    : Date.parse(dateKey(new Date(earliest.time)) + "T00:00:00+09:00");
  const describe = formatValue ?? (({ value }: Point) => labels?.[value - 1] ?? String(value));

  return (
    <ChartCard title={<>{icon}{title}</>} description={description}
      table={ordered.length > 1 ? { columns: ["日付", title], rows: ordered.map((point) => [formatTime(point.time), describe(point)]) } : undefined}>
      {!latest || !active ? (
        <p className="mt-3 py-3 text-sm text-[var(--dim)]">この期間に入力された値はありません。</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-xl bg-[var(--surface-soft)] px-3 py-2.5">
            <div className="grid gap-0.5">
              <span className="text-xs font-bold text-[var(--dim)]">最新の記録</span>
              <strong className="font-bold tabular-nums">{describe(latest)}</strong>
            </div>
            <time dateTime={new Date(latest.time).toISOString()} className="text-xs tabular-nums text-[var(--dim)]">
              {formatTime(latest.time)}
            </time>
          </div>
          {overview}
          {ordered.length === 1 ? selectedDetails?.(latest) : (
            <details className="mt-3 border-t border-[var(--border)]" onToggle={(event) => setTimelineOpen(event.currentTarget.open)}>
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">日付別の推移</summary>
              {timelineOpen && (
                <>
                  <ChartViewport>
                    {(width) => (
                      <LineChart data={series} margin={{ ...chartMargin, top: 12 }} aria-label={title + "の日付別の推移"}>
                        <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 4" vertical={false} />
                        <XAxis type="number" dataKey="time" domain={[start, range.end]} ticks={rankTimeTicks(start, range.end, width)}
                          allowDataOverflow tickFormatter={rankDateTick} tick={axisTick} minTickGap={7} />
                        <YAxis type="number" domain={[0.65, 5.35]} allowDataOverflow ticks={[...ratingLevels]} width={23} tick={axisTick} />
                        <Line dataKey="value" stroke={color} strokeWidth={1.5} type="linear" connectNulls={false}
                          activeDot={false} isAnimationActive={false}
                          dot={({ cx, cy, payload }: { cx?: number; cy?: number; payload?: Point }) => {
                            if (cx == null || cy == null || !payload || !("id" in payload)) return <g />;
                            const { id, time } = payload;
                            const selected = id === active.id;
                            const select = () => setChosen(id);
                            return (
                              <g key={id} role="button" tabIndex={0} aria-label={formatTime(time) + " " + title + " " + describe(payload)}
                                aria-pressed={selected} className="cursor-pointer" onFocus={select} onClick={select}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    select();
                                  }
                                }}>
                                <circle cx={cx} cy={cy} r={12} fill="transparent" />
                                <circle cx={cx} cy={cy} r={selected ? 5 : 3.5} fill={color}
                                  stroke={selected ? "var(--text)" : "var(--surface)"} strokeWidth={selected ? 1.5 : 1} pointerEvents="none" />
                              </g>
                            );
                          }} />
                      </LineChart>
                    )}
                  </ChartViewport>
                  <div className="mt-1 flex min-h-12 items-center justify-between gap-2 rounded-xl bg-[var(--surface-soft)] px-2 py-1">
                    <button type="button" aria-label={title + "の前の記録"} disabled={activeIndex === 0} onClick={() => setChosen(ordered[activeIndex - 1]?.id)}
                      className="min-h-11 min-w-11 shrink-0 rounded-xl font-bold disabled:opacity-30">‹</button>
                    <p className="min-w-0 text-center text-xs tabular-nums" aria-live="polite">
                      <span className="block text-[var(--dim)]">{formatTime(active.time)}</span>
                      <span className="block font-bold">{describe(active)} <span className="font-normal text-[var(--dim)]">（{activeIndex + 1}/{ordered.length}）</span></span>
                    </p>
                    <button type="button" aria-label={title + "の次の記録"} disabled={activeIndex + 1 === ordered.length} onClick={() => setChosen(ordered[activeIndex + 1]?.id)}
                      className="min-h-11 min-w-11 shrink-0 rounded-xl font-bold disabled:opacity-30">›</button>
                  </div>
                </>
              )}
              {timelineOpen && selectedDetails?.(active)}
            </details>
          )}
        </>
      )}
    </ChartCard>
  );
}
