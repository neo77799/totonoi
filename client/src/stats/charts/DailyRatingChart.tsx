import { useState } from "react";
import { CartesianGrid, Scatter, ScatterChart, XAxis, YAxis } from "recharts";
import { dateKey } from "../../records/dates";
import type { RecordItem } from "../../records/types";
import { dailyRatingPoints, ratingLevels, type Range } from "../reviewData";
import { ChartViewport } from "./ChartCard";
import { axisTick, chartMargin, rankDateTick, rankTimeTicks } from "./chartStyles";

export const ratingMetrics = [
  { field: "amount", label: "量", color: "var(--drop)" },
  { field: "pleasure", label: "気持ちよさ", color: "var(--chart-pleasure)" },
] as const;

type DailyPoint = ReturnType<typeof dailyRatingPoints>[number];
type DotProps = { cx?: number; cy?: number; payload?: DailyPoint };

export function DailyRatingChart({ records, range }: { records: RecordItem[]; range: Range }) {
  const [metric, setMetric] = useState<(typeof ratingMetrics)[number]>(ratingMetrics[0]);
  const [chosen, setChosen] = useState<string>();
  const points = dailyRatingPoints(records, metric.field);
  const storedIndex = points.findIndex((point) => point.id === chosen);
  const activeIndex = storedIndex === -1 ? points.length - 1 : storedIndex;
  const active = points[activeIndex];
  const previous = points[activeIndex - 1];
  const next = points[activeIndex + 1];
  const start = Number.isFinite(range.start) || !active ? range.start : firstRecordDay(records);
  const describe = (point: DailyPoint) => `${metric.label} ${point.value} · ${point.count}件`;

  return (
    <>
      <div role="group" aria-label="推移を見る項目" className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--surface-soft)] p-1">
        {ratingMetrics.map((option) => (
          <button type="button" key={option.field} aria-pressed={metric === option} onClick={() => {
            if (option === metric) return;
            setMetric(option);
            setChosen(undefined);
          }} className={`min-h-11 rounded-xl text-sm font-bold ${metric === option
            ? "bg-[var(--selected)] text-[var(--selected-ink)]" : ""}`}>
            {option.label}
          </button>
        ))}
      </div>
      {active ? (
        <>
          <ChartViewport>
            {(width) => (
              <ScatterChart margin={chartMargin} aria-label={`${metric.label}の日付別の推移`}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 4" vertical={false} />
                <XAxis type="number" dataKey="time" domain={[start, range.end]} ticks={rankTimeTicks(start, range.end, width)}
                  allowDataOverflow tickFormatter={rankDateTick} tick={axisTick} minTickGap={7} />
                <YAxis type="number" dataKey="value" domain={[0.65, 5.35]} allowDataOverflow ticks={[...ratingLevels]} width={23} tick={axisTick} />
                <Scatter data={points} isAnimationActive={false}
                  shape={({ cx, cy, payload }: DotProps) => {
                    if (cx == null || cy == null || !payload) return <g />;
                    const selected = payload.id === active.id;
                    const select = () => setChosen(payload.id);
                    return (
                      <g role="button" tabIndex={0} aria-pressed={selected}
                        aria-label={`${payload.day.replaceAll("-", "/")} ${describe(payload)}`}
                        className="cursor-pointer" onFocus={select} onClick={select} onKeyDown={(event) => {
                          if (event.key !== "Enter" && event.key !== " ") return;
                          event.preventDefault();
                          select();
                        }}>
                        <circle cx={cx} cy={cy} r={10} fill="transparent" />
                        <circle cx={cx} cy={cy} r={selected ? 5.5 : 4} fill={metric.color}
                          stroke={selected ? "var(--text)" : "var(--surface)"} strokeWidth={1.5} pointerEvents="none" />
                      </g>
                    );
                  }} />
              </ScatterChart>
            )}
          </ChartViewport>
          <div className="mt-1 flex items-center justify-between gap-2 rounded-2xl bg-[var(--surface-soft)] px-1 py-1">
            <button type="button" aria-label="前の点" disabled={!previous}
              onClick={() => setChosen(previous?.id)}
              className="min-h-11 min-w-11 rounded-xl font-bold disabled:opacity-30">‹</button>
            <p className="text-center text-xs tabular-nums" aria-live="polite">
              <span className="block text-[var(--dim)]">{active.day.replaceAll("-", "/")}</span>
              <span className="block font-bold">{describe(active)}</span>
            </p>
            <button type="button" aria-label="次の点" disabled={!next}
              onClick={() => setChosen(next?.id)}
              className="min-h-11 min-w-11 rounded-xl font-bold disabled:opacity-30">›</button>
          </div>
        </>
      ) : <p className="py-4 text-sm text-[var(--dim)]">この期間に「{metric.label}」の入力はありません。</p>}
    </>
  );
}

function firstRecordDay(records: readonly RecordItem[]) {
  const first = records.reduce((earliest, record) => Math.min(earliest, Date.parse(record.occurredAt)), Infinity);
  return Date.parse(`${dateKey(new Date(first))}T00:00:00+09:00`);
}
