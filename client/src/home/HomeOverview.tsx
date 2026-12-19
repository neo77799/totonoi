import { CrayonHeart, ScaleIcon } from "../components/markers";
import { fmtDate, fmtShortDate } from "../records/dates";
import type { WeightItem } from "../records/types";
import type { Stats } from "../stats/calculateStats";
import { splitWeightTimeline } from "../stats/weightTimeline";

const DAY_MS = 86_400_000;

function WeightTrend({ measurements }: { measurements: { timestamp: number; kg: number }[] }) {
  const first = measurements[0];
  const last = measurements.at(-1);
  if (!first || !last || first.timestamp === last.timestamp) return null;
  const values = measurements.map(({ kg }) => kg);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const center = (min + max) / 2;
  const range = Math.max(max - min, 0.5);
  const x = (time: number) => 7 + ((time - first.timestamp) / (last.timestamp - first.timestamp)) * 146;
  const y = (kg: number) => 37 - ((kg - center) / range) * 44;
  const baseline = 68;

  return (
    <svg role="img" aria-label={`体重の推移、直近90日で${measurements.length}件`}
      viewBox="0 0 160 76" className="h-full max-h-32 min-h-16 w-full min-w-0 text-[var(--mint-deep)]">
      {splitWeightTimeline(measurements).map((segment) => {
        const start = segment[0];
        const end = segment.at(-1);
        if (!start || !end || start === end) return null;
        const line = segment.map(({ timestamp, kg }) => `${x(timestamp)},${y(kg)}`).join(" ");
        return (
          <g key={start.timestamp}>
            <polygon fill="currentColor" fillOpacity=".14" points={`${x(start.timestamp)},${baseline} ${line} ${x(end.timestamp)},${baseline}`} />
            <polyline fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" points={line} />
          </g>
        );
      })}
      {measurements.map(({ timestamp, kg }) => (
        <circle key={timestamp} cx={x(timestamp)} cy={y(kg)} r="3.5" fill="currentColor" stroke="var(--surface)" strokeWidth="1" />
      ))}
    </svg>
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
      <div className={`grid items-center gap-3 rounded-[22px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 sm:gap-5 sm:px-6 sm:py-5 ${showTrend ? "grid-cols-2" : ""}`}>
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
          <div className="min-w-0 self-stretch border-l border-[var(--border)] pl-2 sm:pl-4">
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
