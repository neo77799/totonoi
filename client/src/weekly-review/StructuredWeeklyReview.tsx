import { useState } from "react";
import { Totomaru } from "../mascot/Totomaru";
import { restChartIds, SleepFatigueChart } from "./SleepFatigueChart";
import type { StructuredReview, WeeklyReviewChartData, WeeklyReviewSection } from "./useWeeklyReviews";
import { WeeklyReviewChart } from "./WeeklyReviewChart";

const categoryLabels = {
  overall: "今週の総評",
  pace: "ととのいのペース",
  hot: "ほてほての波",
  ratings: "気持ちよさ・量",
  methods: "ととのい方",
  duration: "ととのい時間",
  holds: "おあずけの振り返り",
  mood: "気分とこころ",
  rest: "睡眠と疲れ",
  weight: "体重のようす",
  intention: "今日の予定と実際",
  counseling: "ととまるとの相談",
  comparison: "先週との違い",
  highlight: "今週の花まる",
  reflection: "今週の反省",
} satisfies Record<WeeklyReviewSection["id"], string>;

export function WeeklyReviewStars({ value }: { value: WeeklyReviewSection["stars"] }) {
  if (value == null) return <span className="shrink-0 text-xs font-bold text-[var(--dim)]">評価保留</span>;
  return <span className="shrink-0 font-bold text-[var(--accent-deep)]" role="img" aria-label={`5つ星のうち${value}つ星`}>
    {"★".repeat(value)}{"☆".repeat(5 - value)}
  </span>;
}

function CategoryContent({ section, charts, overall }: {
  section: WeeklyReviewSection;
  charts: ReadonlyMap<string, WeeklyReviewChartData>;
  overall?: boolean;
}) {
  const firstRestChart = section.chartIds.findIndex((id) => id === restChartIds.sleep || id === restChartIds.fatigue);
  return (
    <div className="grid min-w-0 gap-3">
      <div className="grid gap-1">
        <p className="text-sm font-bold">評価</p>
        <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{section.evaluation}</p>
      </div>
      <div className="flex min-w-0 items-start gap-3 rounded-xl bg-[var(--surface-soft)] p-3">
        {overall && <div className="size-12 shrink-0"><Totomaru mood="normal" /></div>}
        <div className="min-w-0">
          <p className="text-sm font-bold">ととまるからのアドバイス</p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{section.advice}</p>
        </div>
      </div>
      {section.chartIds.length === 0 ? <p className="text-sm text-[var(--dim)]">この項目のグラフはありません。</p>
        : section.chartIds.map((id, index) => {
          if (id === restChartIds.sleep || id === restChartIds.fatigue) {
            return index === firstRestChart && <SleepFatigueChart key="sleep-fatigue" sleep={charts.get(restChartIds.sleep)} fatigue={charts.get(restChartIds.fatigue)} />;
          }
          const chart = charts.get(id);
          return chart && <WeeklyReviewChart key={id} chart={chart} />;
        })}
    </div>
  );
}

function FoldedCategory({ section, charts }: {
  section: WeeklyReviewSection;
  charts: ReadonlyMap<string, WeeklyReviewChartData>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details className="group rounded-xl border border-[var(--border)]" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="shrink-0 text-[var(--dim)] group-open:rotate-90">›</span>
          {categoryLabels[section.id]}
        </span>
        <WeeklyReviewStars value={section.stars} />
      </summary>
      {open && <div className="border-t border-[var(--border)] p-2 sm:p-3"><CategoryContent section={section} charts={charts} /></div>}
    </details>
  );
}

export function StructuredWeeklyReview({ report }: { report: StructuredReview }) {
  const sections = new Map(report.sections.map((section) => [section.id, section]));
  const charts = new Map(report.charts.map((chart) => [chart.id, chart]));
  const overall = sections.get("overall");
  return (
    <div className="mt-4 grid min-w-0 gap-3">
      {overall && (
        <section className="grid min-w-0 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h4 className="font-bold">{categoryLabels.overall}</h4>
            <WeeklyReviewStars value={overall.stars} />
          </div>
          <CategoryContent section={overall} charts={charts} overall />
        </section>
      )}
      {(Object.keys(categoryLabels) as WeeklyReviewSection["id"][]).filter((id) => id !== "overall").map((id) => {
        const section = sections.get(id);
        return section && <FoldedCategory key={id} section={section} charts={charts} />;
      })}
    </div>
  );
}
