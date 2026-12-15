import { useMemo, useState } from "react";
import type { CounselingEntry } from "../counseling/useCounseling";
import { dateKey, fmtShortDate } from "../records/dates";
import type { RecordItem, UrgeItem, WeightItem } from "../records/types";
import type { SupportData } from "../support/model";
import { CounselingReview } from "./charts/CounselingReview";
import { SupportReview, TotonoiReview } from "./charts/ReviewCharts";
import { RhythmCharts } from "./charts/RhythmCharts";
import { UrgeCharts } from "./charts/UrgeCharts";
import { WeightChart } from "./charts/WeightChart";
import { calculateStats } from "./calculateStats";
import { graphRange, inRange, type RangeDays } from "./reviewData";
import { StatsSummary } from "./StatsSummary";
import { useChartData } from "./useChartData";

type Source = { records: RecordItem[]; urges: UrgeItem[]; weights: WeightItem[]; today: string };

const categories = {
  rhythm: "体重・これまでのまとめ",
  review: "ととのいの振り返り",
  support: "おあずけと計測",
  counseling: "今日のようす",
};
type Category = keyof typeof categories;
const ranges = [7, 30, 90, "all"] as const;

export function GraphScreen({ records, urges, weights, today, support, counseling, serverNow, onRetrySupport, onRetryCounseling }: Source & {
  support?: SupportData;
  counseling?: readonly CounselingEntry[];
  serverNow?: number;
  onRetrySupport?: () => void;
  onRetryCounseling?: () => void;
}) {
  const [category, setCategory] = useState<Category>("rhythm");
  const [days, setDays] = useState<RangeDays>(30);
  const range = graphRange(today, days);
  const current = records.filter((record) => inRange(Date.parse(record.occurredAt), range));
  const now = serverNow ?? Date.now();
  return (
    <div className="mt-4 min-w-0" aria-label="グラフ">
      <section aria-label="グラフの表示設定" className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
        <h2 className="mb-3 font-bold">グラフ</h2>
        <div aria-label="振り返る内容" role="group" className="grid grid-cols-2 gap-2">
          {(Object.keys(categories) as Category[]).map((key) => (
            <button type="button" key={key} aria-pressed={category === key} onClick={() => setCategory(key)}
              className={`min-h-11 rounded-xl px-2 py-1 text-xs font-bold ${category === key
                ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface-soft)]"}`}>
              {categories[key]}
            </button>
          ))}
        </div>
        {category !== "rhythm" && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-bold">
              集計期間
              <select value={days} onChange={(event) => {
                const next = event.target.value;
                setDays(ranges.find((range) => String(range) === next) ?? 30);
              }} className="min-h-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3">
                {ranges.map((range) => <option key={range} value={range}>{range === "all" ? "すべて" : `直近${range}日`}</option>)}
              </select>
            </label>
            {Number.isFinite(range.start) && (
              <p className="text-xs tabular-nums text-[var(--dim)]">{fmtShortDate(dateKey(new Date(range.start)))}〜{fmtShortDate(today)}</p>
            )}
          </div>
        )}
      </section>
      {category === "review" && <TotonoiReview records={current} range={range} />}
      {category === "support" && (support
        ? <SupportReview support={support} range={range} now={now} />
        : <GraphStatus onRetry={onRetrySupport} />)}
      {category === "counseling" && (counseling
        ? <CounselingReview entries={counseling} range={range} />
        : <GraphStatus onRetry={onRetryCounseling} />)}
      {category === "rhythm" && <RhythmReview records={records} urges={urges} weights={weights} today={today} />}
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

function RhythmReview({ records, urges, weights, today }: Source) {
  const stats = useMemo(() => {
    const byDate = new Map<string, RecordItem[]>();
    for (const record of records) {
      const key = dateKey(new Date(record.occurredAt));
      const day = byDate.get(key);
      if (day) day.push(record);
      else byDate.set(key, [record]);
    }
    return calculateStats(records, urges, byDate, today);
  }, [records, urges, today]);
  const { monthChart, urgeChart, weightChart } = useChartData(records, urges, weights, today);
  return (
    <>
      <div className="mt-4"><WeightChart weightChart={weightChart} /></div>
      <StatsSummary stats={stats} />
      <section aria-label="回数・ほてほてのグラフ" className="mt-4 space-y-4">
        <RhythmCharts monthChart={monthChart} gaps={stats.gaps} />
        <UrgeCharts urgeChart={urgeChart} stats={stats} />
      </section>
    </>
  );
}
