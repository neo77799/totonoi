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

function CategoryCharts({ chartIds, charts }: {
  chartIds: WeeklyReviewSection["chartIds"];
  charts: ReadonlyMap<string, WeeklyReviewChartData>;
}) {
  if (chartIds.length === 0) return <p className="text-sm text-[var(--dim)]">この項目のグラフはありません。</p>;

  const firstRestChart = chartIds.findIndex((id) => id === restChartIds.sleep || id === restChartIds.fatigue);
  return chartIds.map((id, index) => {
    if (id === restChartIds.sleep || id === restChartIds.fatigue) {
      return index === firstRestChart && <SleepFatigueChart key="sleep-fatigue" sleep={charts.get(restChartIds.sleep)} fatigue={charts.get(restChartIds.fatigue)} />;
    }
    const chart = charts.get(id);
    return chart && <WeeklyReviewChart key={id} chart={chart} />;
  });
}

function CategoryContent({ section, charts, overall, evidence }: {
  section: WeeklyReviewSection;
  charts: ReadonlyMap<string, WeeklyReviewChartData>;
  overall?: boolean;
  evidence?: ReadonlyMap<string, EvidenceFact>;
}) {
  return (
    <div className="grid min-w-0 gap-3">
      {evidence && section.stars != null && section.ratingReason && (
        <p className="text-sm leading-relaxed text-[var(--dim)] [overflow-wrap:anywhere]">
          <span className="mr-2 font-bold">星の理由</span>{section.ratingReason}
        </p>
      )}
      <div className="grid gap-1">
        <p className="text-sm font-bold">評価</p>
        <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{section.evaluation}</p>
      </div>
      {section.advice && (
        <div className="flex min-w-0 items-start gap-3 rounded-xl bg-[var(--surface-soft)] p-3">
          {overall && <div className="size-12 shrink-0"><Totomaru mood="normal" /></div>}
          <div className="min-w-0">
            <p className="text-sm font-bold">ととまるからのアドバイス</p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{section.advice}</p>
          </div>
        </div>
      )}
      {evidence && <SelectedEvidence section={section} evidence={evidence} />}
      <CategoryCharts chartIds={section.chartIds} charts={charts} />
    </div>
  );
}


function FoldedCategory({ section, charts, evidence }: {
  section: WeeklyReviewSection;
  charts: ReadonlyMap<string, WeeklyReviewChartData>;
  evidence?: ReadonlyMap<string, EvidenceFact>;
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
      {open && <div className="border-t border-[var(--border)] p-2 sm:p-3"><CategoryContent section={section} charts={charts} evidence={evidence} /></div>}
    </details>
  );
}

const editorialText = "whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]";
const evidenceNumber = new Intl.NumberFormat("ja", { maximumFractionDigits: 2 });

type EvidenceFact = NonNullable<StructuredReview["evidence"]>[number];

function EditorialEvidence({ fact }: { fact: EvidenceFact }) {
  return (
    <p className="text-xs leading-relaxed text-[var(--dim)] [overflow-wrap:anywhere]">
      {fact.summary ?? [
        fact.label,
        ...fact.values.map((value, index) => {
          const label = fact.valueLabels[index];
          return `${label ? `${label} ` : ""}${evidenceNumber.format(value)}${fact.unit}`;
        }),
      ].join(" · ")}
    </p>
  );
}

function selectedFacts(section: WeeklyReviewSection, evidence: ReadonlyMap<string, EvidenceFact>) {
  return (section.evidenceIds ?? []).flatMap((id) => {
    const fact = evidence.get(id);
    return fact ? [fact] : [];
  });
}

function SelectedEvidence({ section, evidence }: {
  section: WeeklyReviewSection;
  evidence: ReadonlyMap<string, EvidenceFact>;
}) {
  const facts = selectedFacts(section, evidence);
  if (!facts.length) return null;
  return (
    <div className="grid min-w-0 gap-1">
      <p className="text-xs font-bold text-[var(--dim)]">参考にした記録</p>
      {facts.map((fact) => <EditorialEvidence key={fact.id} fact={fact} />)}
    </div>
  );
}


function EditorialRating({ section }: { section: WeeklyReviewSection }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
      <WeeklyReviewStars value={section.stars} />
      {section.stars != null && section.ratingReason && (
        <p className="basis-full text-xs leading-relaxed text-[var(--dim)] [overflow-wrap:anywhere]">
          <span className="mr-2 font-bold">星の理由</span>{section.ratingReason}
        </p>
      )}
    </div>
  );
}

function EditorialCharts({ section, charts, label }: {
  section: WeeklyReviewSection;
  charts: ReadonlyMap<string, WeeklyReviewChartData>;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  if (!section.chartIds.length) return null;
  return (
    <details className="group min-w-0" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-bold text-[var(--accent-deep)] [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="group-open:rotate-90">›</span>{label}
      </summary>
      {open && <div className="grid min-w-0 gap-2"><CategoryCharts chartIds={section.chartIds} charts={charts} /></div>}
    </details>
  );
}

function EditorialNote({ section, charts, title, evidence }: {
  section: WeeklyReviewSection;
  charts: ReadonlyMap<string, WeeklyReviewChartData>;
  title: string;
  evidence: ReadonlyMap<string, EvidenceFact>;
}) {
  return (
    <section className="grid min-w-0 content-start gap-2 rounded-xl border border-[var(--border)] px-3 py-3">
      <h4 className="text-sm font-bold">{title}</h4>
      <p className={editorialText}>{section.evaluation}</p>
      {section.advice && <p className={`${editorialText} text-[var(--accent-deep)]`}>{section.advice}</p>}
      <EditorialRating section={section} />
      <SelectedEvidence section={section} evidence={evidence} />
      <EditorialCharts section={section} charts={charts} label={`${title}のグラフ`} />
    </section>
  );
}

function EditorialReview({ report, comment, overall, sections, charts }: {
  report: StructuredReview;
  comment: string;
  overall: WeeklyReviewSection;
  sections: ReadonlyMap<WeeklyReviewSection["id"], WeeklyReviewSection>;
  charts: ReadonlyMap<string, WeeklyReviewChartData>;
}) {
  const evidence = new Map((report.evidence ?? []).map((fact) => [fact.id, fact]));
  const [leadFact] = selectedFacts(overall, evidence);
  const highlight = sections.get("highlight");
  const reflection = sections.get("reflection");
  const details = [...sections.values()].filter(({ id }) => id !== "overall" && id !== "highlight" && id !== "reflection");

  return (
    <div className="mt-4 grid min-w-0 gap-4">
      <section className="min-w-0 rounded-xl bg-[var(--surface-soft)] p-3 sm:p-4">
        <header className="mb-2 flex items-center gap-2">
          <div className="size-9 shrink-0"><Totomaru mood="normal" /></div>
          <h4 className="text-sm font-bold">ととまるの週間総評</h4>
        </header>
        <div className="grid min-w-0 gap-2">
          {leadFact && <EditorialEvidence fact={leadFact} />}
          <p className={editorialText}>{overall.evaluation}</p>
          <p className={editorialText}>{comment}</p>
          <EditorialRating section={overall} />
        </div>
        <EditorialCharts section={overall} charts={charts} label="総評のグラフ" />
      </section>
      {(highlight || reflection) && (
        <div className="grid min-w-0 gap-2 sm:grid-cols-2">
          {highlight && <EditorialNote section={highlight} charts={charts} title={categoryLabels.highlight} evidence={evidence} />}
          {reflection && <EditorialNote section={reflection} charts={charts} title="来週に向けて" evidence={evidence} />}
        </div>
      )}
      <section className="grid min-w-0 gap-2">
        <h4 className="text-sm font-bold">カテゴリー別の振り返り</h4>
        {details.map((section) => <FoldedCategory key={section.id} section={section} charts={charts} evidence={evidence} />)}
      </section>
    </div>
  );
}


export function StructuredWeeklyReview({ report, comment }: { report: StructuredReview; comment: string }) {
  const sections = new Map(report.sections.map((section) => [section.id, section]));
  const charts = new Map(report.charts.map((chart) => [chart.id, chart]));
  const overall = sections.get("overall");
  if (report.editorialVersion === 1 && overall) {
    return <EditorialReview report={report} comment={comment} overall={overall} sections={sections} charts={charts} />;
  }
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
