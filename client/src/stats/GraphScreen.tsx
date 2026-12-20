import { useState } from "react";
import type { CounselingEntry } from "../counseling/useCounseling";
import { dateKey, fmtShortDate } from "../records/dates";
import type { Mode, RecordItem, UrgeItem, WeightItem } from "../records/types";
import type { SupportData } from "../support/model";
import { WeeklyReviewScreen } from "../weekly-review/WeeklyReviewScreen";
import { CounselingReview } from "./charts/CounselingReview";
import { SupportReview, TotonoiReview } from "./charts/ReviewCharts";
import { RhythmCharts } from "./charts/RhythmCharts";
import { UrgeCharts } from "./charts/UrgeCharts";
import { WeightChart } from "./charts/WeightChart";
import { graphScope } from "./graphScope";
import { graphRange, inRange, type RangeDays } from "./reviewData";
import { StatsSummary } from "./StatsSummary";
import { useChartData } from "./useChartData";

type Source = { records: RecordItem[]; urges: UrgeItem[]; weights: WeightItem[]; today: string };

const categories = {
  rhythm: "体重・これまでのまとめ",
  review: "ととのいの振り返り",
  support: "おあずけと計測",
  counseling: "今日のようす",
  weekly: "週間総評",
};
type Category = keyof typeof categories;
const ranges = [7, 30, 90, "all"] as const;
const rangeLabel = (days: RangeDays) => days === "all" ? "全期間" : `直近${days}日`;

export function GraphScreen({ mode, records, urges, weights, today, startDate, onSettings, support, counseling, serverNow, onRetrySupport, onRetryCounseling, weeklyReviewWeekStart }: Source & {
  mode: Mode;
  startDate: string | null;
  onSettings: () => void;
  support?: SupportData;
  counseling?: readonly CounselingEntry[];
  serverNow?: number;
  onRetrySupport?: () => void;
  onRetryCounseling?: () => void;
  weeklyReviewWeekStart?: string | null;
}) {
  const [category, setCategory] = useState<Category>(() => weeklyReviewWeekStart ? "weekly" : "rhythm");
  const [initialReviewWeek, setInitialReviewWeek] = useState(weeklyReviewWeekStart ?? undefined);
  const [days, setDays] = useState<RangeDays>(30);
  const [showPast, setShowPast] = useState(false);
  const now = serverNow ?? Date.now();
  const scope = graphScope(records, urges, today, startDate, now);
  const requestedRange = graphRange(today, days);
  const range = startDate && !showPast && category === "review"
    ? { ...requestedRange, start: Math.max(requestedRange.start, Date.parse(`${startDate}T00:00:00+09:00`)) }
    : requestedRange;
  const period = category === "review" && startDate && !showPast && days === "all" ? "集計の開始日以降" : rangeLabel(days);
  return (
    <div className="mt-4 min-w-0" aria-label="グラフ">
      <section aria-label="グラフの表示設定" className="border-b border-[var(--border)] px-1 pb-4">
        <h2 className="mb-3 font-bold">グラフ</h2>
        <div aria-label="振り返る内容" role="group" className="grid grid-cols-2 gap-2">
          {(Object.keys(categories) as Category[]).map((key) => (
            <button type="button" key={key} aria-pressed={category === key} onClick={() => {
              if (key !== "weekly") setInitialReviewWeek(undefined);
              setCategory(key);
            }}
              className={`min-h-11 rounded-xl px-2 py-1 text-xs font-bold ${key === "weekly" ? "col-span-2" : ""} ${category === key
                ? "bg-[var(--selected)] text-[var(--selected-ink)]" : "bg-[var(--surface-soft)]"}`}>
              {categories[key]}
            </button>
          ))}
        </div>
        {(category === "rhythm" || category === "review") && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={onSettings} className="min-h-11 rounded-xl bg-[var(--surface-soft)] px-3 text-xs font-bold">
              {startDate ? `集計の開始日 ${startDate.replaceAll("-", "/")}` : "集計の開始日を設定"}
            </button>
            {startDate && <label className="flex min-h-11 items-center gap-2 text-xs font-bold">
              <input type="checkbox" checked={showPast} onChange={(event) => setShowPast(event.target.checked)} />
              過去の記録も表示
            </label>}
          </div>
        )}
        {category !== "rhythm" && category !== "weekly" && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-bold">
              集計期間
              <select value={days} onChange={(event) => {
                const next = event.target.value;
                setDays(ranges.find((range) => String(range) === next) ?? 30);
              }} className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3">
                {ranges.map((range) => <option key={range} value={range}>
                  {category === "review" && startDate && !showPast && range === "all" ? "開始日以降すべて" : rangeLabel(range)}
                </option>)}
              </select>
            </label>
            {Number.isFinite(range.start) && (
              <p className="text-xs tabular-nums text-[var(--dim)]">{fmtShortDate(dateKey(new Date(range.start)))}〜{fmtShortDate(today)}</p>
            )}
          </div>
        )}
      </section>
      {category === "review" && <TotonoiReview records={records.filter((record) => inRange(Date.parse(record.occurredAt), range))} range={range} period={period} />}
      {category === "support" && (support
        ? <SupportReview support={support} range={range} now={now} period={period} />
        : <GraphStatus onRetry={onRetrySupport} />)}
      {category === "counseling" && (counseling
        ? <CounselingReview entries={counseling} range={range} period={period} />
        : <GraphStatus onRetry={onRetryCounseling} />)}
      {category === "rhythm" && <RhythmReview records={showPast ? records : scope.records} urges={showPast ? urges : scope.urges}
        weights={weights} today={today} startDate={startDate} showPast={showPast} stats={scope.stats} />}
      {category === "weekly" && <WeeklyReviewScreen mode={mode} initialWeekStart={initialReviewWeek} />}
    </div>
  );
}

function GraphStatus({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="mt-4 rounded-[28px] bg-[var(--surface)] p-4 text-sm text-[var(--dim)]" role="status">
      {onRetry ? "記録を読み込めませんでした。" : "記録を読み込み中…"}
      {onRetry && <button type="button" onClick={onRetry} className="ml-2 min-h-11 rounded-xl bg-[var(--surface-soft)] px-3 font-bold">再読み込み</button>}
    </div>
  );
}

function RhythmReview({ records, urges, weights, today, stats, startDate, showPast }: Source & {
  stats: ReturnType<typeof graphScope>["stats"]; startDate: string | null; showPast: boolean;
}) {
  const { monthChart, weightChart } = useChartData(records, urges, weights, today, showPast ? null : startDate);
  return (
    <>
      <div className="mt-4"><WeightChart weightChart={weightChart} today={today} /></div>
      <StatsSummary stats={stats} startDate={startDate}
        monthUrges={urges.filter(({ occurredAt }) => {
          const date = dateKey(new Date(occurredAt));
          return (!startDate || date >= startDate) && date.slice(0, 7) === today.slice(0, 7);
        }).length} />
      <section aria-label="回数・ほてほてのグラフ" className="mt-4 space-y-4">
        <RhythmCharts monthChart={monthChart} gaps={stats.gaps} startDate={startDate} showPast={showPast} />
        <UrgeCharts urges={urges} today={today} stats={stats} startDate={startDate} showPast={showPast} />
      </section>
    </>
  );
}
