import { useEffect, useRef, useState } from "react";
import { CrayonHeart, ScaleIcon } from "../components/markers";
import { fmtDate, fmtShortDate } from "../records/dates";
import type { WeightItem } from "../records/types";
import type { Stats } from "../stats/calculateStats";
import { splitWeightTimeline } from "../stats/weightTimeline";

const DAY_MS = 86_400_000;
const CHART_PADDING = 6;
const CHART_VERTICAL_PADDING = 9;
const WEIGHT_LABEL_GUTTER = 48;
const SPARSE_MARKER_LIMIT = 12;
const tickWeight = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 1 });

type Measurement = { timestamp: number; kg: number };

function trailingWeightAverage(segment: Measurement[]) {
  let start = 0;
  let total = 0;
  return segment.map(({ timestamp, kg }, index) => {
    total += kg;
    let oldest = segment[start];
    while (oldest && timestamp - oldest.timestamp >= 7 * DAY_MS) {
      total -= oldest.kg;
      oldest = segment[++start];
    }
    return { timestamp, kg: total / (index - start + 1) };
  });
}

function weightTicks(values: number[]) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const padding = Math.max(0.15, (max - min) * 0.08);
  const estimate = Math.max(1, max - min + padding * 2) / 2;
  const magnitude = 10 ** Math.floor(Math.log10(estimate));
  const step = ([1, 2, 5, 10].find((factor) => factor * magnitude >= estimate) ?? 10) * magnitude;
  const first = Math.floor((min - padding) / step);
  const last = Math.ceil((max + padding) / step);
  return Array.from({ length: last - first + 1 }, (_, index) => Number(((first + index) * step).toFixed(1)));
}

function WeightTrend({ measurements }: { measurements: Measurement[] }) {
  const chart = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!chart.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(chart.current);
    return () => observer.disconnect();
  }, []);

  const first = measurements[0];
  const last = measurements.at(-1);
  const plotRight = size.width - WEIGHT_LABEL_GUTTER;
  const canPlot = first && last && first.timestamp !== last.timestamp
    && plotRight > CHART_PADDING && size.height > 2 * CHART_VERTICAL_PADDING;
  const x = (time: number) => CHART_PADDING + ((time - (first?.timestamp ?? 0))
    / ((last?.timestamp ?? 0) - (first?.timestamp ?? 0))) * (plotRight - CHART_PADDING);
  const segments = splitWeightTimeline(measurements);
  const dense = measurements.length > SPARSE_MARKER_LIMIT || (canPlot && measurements.some((point, index) => {
    const previous = measurements[index - 1];
    return previous && x(point.timestamp) - x(previous.timestamp) < 8;
  }));
  const lines = dense ? segments.map(trailingWeightAverage) : segments;
  const values = lines.flatMap((segment) => segment.map(({ kg }) => kg));
  const ticks = weightTicks(values);
  const min = ticks[0]!;
  const max = ticks.at(-1)!;
  const baseline = size.height - CHART_VERTICAL_PADDING;
  const y = (kg: number) => baseline - ((kg - min) / (max - min)) * (baseline - CHART_VERTICAL_PADDING);
  const markers = dense ? lines.flatMap((segment) =>
    segment.length === 1 ? segment : segment.filter((point) => point.timestamp === last?.timestamp)) : measurements;

  return (
    <div className="w-full min-w-0">
      {dense && <p className="pr-1 text-right text-[10px] leading-4 font-medium text-[var(--dim)]">7日移動平均</p>}
      <svg ref={chart} role="img" aria-label={`体重の推移、直近90日で${measurements.length}件${dense ? "、7日移動平均" : ""}、縦軸${tickWeight.format(min)}kgから${tickWeight.format(max)}kg`}
        className="block h-20 w-full min-w-0 text-[var(--mint-deep)] sm:h-28">
        {canPlot && ticks.map((kg) => (
          <g key={kg} data-weight-tick={kg} aria-hidden="true">
            <line x1={CHART_PADDING} x2={plotRight} y1={y(kg)} y2={y(kg)} stroke="var(--chart-grid)" />
            <text x={size.width - 2} y={y(kg)} textAnchor="end" dominantBaseline="middle" fill="var(--dim)"
              fontSize="11" fontWeight="500" className="tabular-nums">
              {tickWeight.format(kg)} kg
            </text>
          </g>
        ))}
        {canPlot && lines.map((segment) => {
          const start = segment[0];
          const end = segment.at(-1);
          if (!start || !end || start === end) return null;
          const line = segment.map(({ timestamp, kg }) => `${x(timestamp)},${y(kg)}`).join(" ");
          return (
            <g key={start.timestamp}>
              <polygon fill="currentColor" fillOpacity={dense ? 0.08 : 0.14} points={`${x(start.timestamp)},${baseline} ${line} ${x(end.timestamp)},${baseline}`} />
              <polyline fill="none" stroke="currentColor" strokeWidth={dense ? 1.5 : 2} strokeLinecap="round" strokeLinejoin="round" points={line} />
            </g>
          );
        })}
        {canPlot && markers.map(({ timestamp, kg }) => (
          <circle key={timestamp} cx={x(timestamp)} cy={y(kg)} r={timestamp === last.timestamp ? 3.25 : 2.75}
            fill="currentColor" stroke="var(--surface)" strokeWidth="0.75" />
        ))}
      </svg>
    </div>
  );
}

export function HomeOverview({ today, weights, stats }: { today: string; weights: WeightItem[]; stats: Stats }) {
  const end = Date.parse(today);
  const measurements = weights.map((weight) => ({ ...weight, timestamp: Date.parse(weight.date) }))
    .filter(({ timestamp, kg }) => Number.isFinite(timestamp) && timestamp <= end && Number.isFinite(kg))
    .sort((a, b) => a.timestamp - b.timestamp);
  const latest = measurements.at(-1);
  const recent = measurements.filter(({ timestamp }) => timestamp >= end - 89 * DAY_MS);
  const showTrend = recent.length >= 2;
  return (
    <section aria-labelledby="home-overview-title" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 id="home-overview-title" className="flex items-center gap-2 text-lg font-extrabold sm:text-xl">
          <span aria-hidden="true" className="h-5 w-1.5 shrink-0 rounded-full bg-[var(--action)]" />今日のようす
        </h2>
        <time dateTime={today} className="shrink-0 text-xs font-medium text-[var(--dim)] sm:text-sm">{fmtDate(today)}</time>
      </div>
      <div className={`grid items-center gap-3 rounded-[22px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 sm:gap-5 sm:px-6 sm:py-5 ${showTrend ? "grid-cols-[minmax(max-content,1fr)_minmax(0,2fr)]" : ""}`}>
        <div className={showTrend ? "min-w-0" : "text-center"}>
          <p className={`flex items-center gap-1.5 text-sm font-bold sm:text-lg ${showTrend ? "" : "justify-center"}`}>
            <span className="grid size-7 shrink-0 place-items-center rounded-[10px] bg-[var(--mint-soft)] sm:size-9"><ScaleIcon size={19} /></span>
            体重
          </p>
          {latest ? (
            <>
              <strong className="mt-1 block whitespace-nowrap text-[clamp(28px,9.6vw,48px)] leading-none font-extrabold -tracking-wide tabular-nums">
                {latest.kg}<span className="ml-1 text-sm tracking-normal sm:text-lg">kg</span>
              </strong>
              <time dateTime={latest.date} className="mt-1 block text-xs font-medium text-[var(--dim)] sm:text-sm">{fmtShortDate(latest.date)}</time>
            </>
          ) : <p className="mt-2 pb-1 text-sm text-[var(--dim)]">まだ体重の記録はありません。</p>}
        </div>
        {showTrend && (
          <div className="flex min-w-0 items-center self-stretch border-l border-[var(--border)] pl-2 sm:pl-4">
            <WeightTrend measurements={recent} />
          </div>
        )}
      </div>
      <dl aria-label="リズムのまとめ" className="grid grid-cols-2 gap-2.5 text-center">
        <div className="grid content-center gap-1 rounded-[20px] bg-[var(--flame-soft)] px-2 py-2.5 sm:py-3.5">
          <dt className="flex items-center justify-center gap-1 text-xs font-bold text-[var(--flame-ink)] sm:gap-1.5 sm:text-sm">
            <CrayonHeart size={18} />今月のととのい
          </dt>
          <dd className="whitespace-nowrap text-3xl leading-none font-extrabold tabular-nums sm:text-4xl">{stats.monthCount}<span className="ml-0.5 text-sm sm:text-base">回</span></dd>
        </div>
        <div className="grid content-center gap-1 rounded-[20px] bg-[var(--mint-soft)] px-2 py-2.5 sm:py-3.5">
          <dt className="flex items-center justify-center gap-1 text-xs font-bold text-[var(--mint-deep)] sm:gap-1.5 sm:text-sm">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4m8-4v4M4 10h16" />
            </svg>
            前回から
          </dt>
          <dd className="whitespace-nowrap text-3xl leading-none font-extrabold tabular-nums sm:text-4xl">
            {stats.sinceLast == null ? "—" : stats.sinceLast === 0 ? <span className="text-xl sm:text-2xl">今日</span>
              : <>{stats.sinceLast}<span className="ml-0.5 text-sm sm:text-base">日</span></>}
          </dd>
        </div>
      </dl>
    </section>
  );
}
