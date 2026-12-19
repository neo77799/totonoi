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
  const x = (time: number) => 5 + ((time - first.timestamp) / (last.timestamp - first.timestamp)) * 130;
  const y = (kg: number) => 24 - ((kg - center) / range) * 32;

  return (
    <svg role="img" aria-label={`体重の推移、直近90日で${measurements.length}件`}
      viewBox="0 0 140 48" className="h-12 w-full min-w-0 max-w-48 justify-self-end text-[var(--mint-deep)]">
      <path d="M5 8H135 M5 24H135 M5 40H135" stroke="var(--border)" strokeDasharray="3 3" />
      {splitWeightTimeline(measurements).map((segment) => segment.length > 1 && (
        <polyline key={segment[0]?.timestamp} fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round"
          points={segment.map(({ timestamp, kg }) => `${x(timestamp)},${y(kg)}`).join(" ")} />
      ))}
      {measurements.map(({ timestamp, kg }) => <circle key={timestamp} cx={x(timestamp)} cy={y(kg)} r="2.4" fill="currentColor" />)}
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
  return (
    <section aria-labelledby="home-overview-title" className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 px-0.5">
        <h2 id="home-overview-title" className="font-bold">今日のようす</h2>
        <time dateTime={today} className="text-xs text-[var(--dim)]">{fmtDate(today)}</time>
      </div>
      <div className="grid grid-cols-2 items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 sm:px-4">
        <div className={recent.length < 2 ? "col-span-2" : undefined}>
          <p className="flex items-center gap-1 text-xs font-bold"><ScaleIcon size={17} />体重</p>
          {latest ? (
            <div className="flex flex-wrap items-baseline gap-x-2">
              <strong className="whitespace-nowrap text-2xl leading-tight tabular-nums">{latest.kg} <span className="text-sm">kg</span></strong>
              <time dateTime={latest.date} className="whitespace-nowrap text-xs text-[var(--dim)]">{fmtShortDate(latest.date)}</time>
            </div>
          ) : <p className="py-1 text-sm text-[var(--dim)]">まだ体重の記録はありません。</p>}
        </div>
        {recent.length >= 2 && <WeightTrend measurements={recent} />}
      </div>
      <dl aria-label="リズムのまとめ" className="grid grid-cols-2 gap-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-x-1 rounded-xl bg-[var(--surface-soft)] px-2 py-2 sm:px-3">
          <dt className="flex items-center gap-1 font-bold"><CrayonHeart size={16} />今月のととのい</dt>
          <dd className="whitespace-nowrap text-base font-bold tabular-nums">{stats.monthCount}<span className="ml-0.5 text-xs">回</span></dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-1 rounded-xl bg-[var(--mint-soft)] px-2 py-2 sm:px-3">
          <dt className="font-bold text-[var(--mint-deep)]">前回から</dt>
          <dd className="whitespace-nowrap text-base font-bold tabular-nums">
            {stats.sinceLast == null ? "—" : stats.sinceLast === 0 ? "今日" : <>{stats.sinceLast}<span className="ml-0.5 text-xs">日</span></>}
          </dd>
        </div>
      </dl>
    </section>
  );
}
