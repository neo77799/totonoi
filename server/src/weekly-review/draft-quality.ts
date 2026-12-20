import type { z } from "@hatch/space-sdk";
import { chartEvidence } from "./evidence";
import { type DraftIssue, type EvidenceFact, type SectionId, type qualityCatalog, type editorialCatalog } from "./quality-contract";
import { type StructuredReview, type chartCatalog, type structuredWrite } from "./structured";

type Draft = z.infer<typeof structuredWrite>;
type Inputs = z.infer<typeof qualityCatalog> & z.infer<typeof chartCatalog> & z.infer<typeof editorialCatalog>;
type HistoryRow = { weekStart: string; structured: StructuredReview | null };
const normalizeAdvice = (text: string) => text.normalize("NFKC").toLocaleLowerCase("ja").replace(/[\s\p{P}\p{S}]+/gu, "");

function equivalent(a: EvidenceFact, b: EvidenceFact) {
  const tolerance = a.unit === "kg" ? 0.3 : a.unit === "分" ? 5 : a.unit === "段階" ? 0.5 : 1e-9;
  return a.label === b.label && a.unit === b.unit && a.values.length === b.values.length
    && a.valueLabels.every((value, index) => value === b.valueLabels[index])
    && a.values.every((value, index) => Math.abs(value - (b.values[index] ?? Infinity)) < tolerance);
}

function repeatedAdvice(
  entry: Draft["sections"][number], facts: EvidenceFact[], history: HistoryRow[],
): DraftIssue | undefined {
  if (facts.length === 0 || !entry.advice) return;
  const advice = normalizeAdvice(entry.advice);
  for (const { weekStart, structured } of history) {
    const previous = structured?.sections.find(({ id }) => id === entry.id);
    if (!structured || !previous) continue;
    const sameIntent = entry.adviceIntent && entry.adviceIntent !== "no-suggestion" && entry.adviceIntent === previous.adviceIntent;
    if (!previous.advice || ((!advice || normalizeAdvice(previous.advice) !== advice) && !sameIntent)) continue;
    const available = structured.evidence ?? chartEvidence(structured.charts.filter(({ id }) => previous.chartIds.includes(id)));
    const pastFacts = previous.evidenceIds
      ? available.filter(({ id }) => previous.evidenceIds?.includes(id))
      : available;
    if (pastFacts.length === 0) continue;
    const comparable = facts.filter((fact) => pastFacts.some(({ id }) => id === fact.id));
    const shared = comparable.some((fact) => pastFacts.some((past) => past.id === fact.id && equivalent(fact, past)));
    const differing = comparable.some((fact) => pastFacts.some((past) => past.id === fact.id && !equivalent(fact, past)));
    const newlySelected = previous.evidenceIds != null && comparable.length < facts.length;
    if (!differing && !newlySelected) continue;
    if (shared && entry.reuseReason) continue;
    return { code: "repeated_advice", sectionId: entry.id, priorWeek: weekStart,
      message: shared ? "前の週と共通する根拠もあります。助言を続ける理由を今週の事実に結びつけてください。"
        : "前の週と比べて根拠が変わっています。今週の記録から助言を組み立て直してください。" };
  }
}

export function checkWeeklyDraft(draft: Draft, data: Inputs, history: HistoryRow[]) {
  const issues: DraftIssue[] = [];
  const issue = (code: DraftIssue["code"], sectionId: SectionId | null, message: string) => issues.push({ code, sectionId, message });
  const editorial = "editorialVersion" in draft;
  if (draft.basisId !== (editorial ? data.editorialBasisId : data.basisId)) {
    issue("stale_basis", null, "週間総評の集計が変わりました。最新の集計から作り直してください。");
    return { issues, report: null };
  }
  const submitted = new Map(draft.sections.map((entry) => [entry.id, entry]));
  const availableFacts = editorial ? data.editorialFacts : data.facts;
  const rubric = editorial ? data.editorialRubric : data.rubric;
  const factsById = new Map(availableFacts.map((fact) => [fact.id, fact]));
  const allowedCharts = new Map(data.catalog.map(({ id, chartIds }) => [id, chartIds]));
  const evidence = new Set<string>();
  const charts = new Set<string>();
  const sections = [];
  for (const { id, evidenceIds, ratings } of rubric) {
    const entry = submitted.get(id);
    if (!entry) {
      issue("invalid_category", id, "このカテゴリーを一つだけ指定してください。");
      continue;
    }
    const validCharts = allowedCharts.get(id) ?? [];
    if (new Set(entry.chartIds).size !== entry.chartIds.length || entry.chartIds.some((chartId) => !validCharts.includes(chartId))) {
      issue("invalid_chart", id, "このカテゴリーの集計にあるグラフを一度ずつ指定してください。");
    }
    if (evidenceIds.length > 0 && entry.evidenceIds.length === 0) {
      issue("missing_evidence", id, "今週の根拠を一つ以上選んでください。");
    }
    if (new Set(entry.evidenceIds).size !== entry.evidenceIds.length || entry.evidenceIds.some((fact) => !evidenceIds.includes(fact))) {
      issue("invalid_evidence", id, "このカテゴリーで使える根拠を一つずつ指定してください。");
    }
    if (entry.stars != null) {
      const stars = entry.stars;
      if (!ratings.some((rating) => entry.evidenceIds.includes(rating.evidenceId) && rating.stars.includes(stars))) {
        issue("unsupported_stars", id, "選んだ根拠で付けられる星を使うか、評価を保留してください。");
      }
      if (!entry.ratingReason || entry.ratingReason.length < 10) {
        issue("missing_rating_reason", id, "星を付けた理由を、根拠に照らして記入してください。");
      }
      if (entry.chartIds.length === 0) issue("invalid_chart", id, "星の根拠に関係するグラフを選んでください。");
      if (!editorial && entry.adviceIntent === "no-suggestion") issue("invalid_advice_intent", id, "星を付ける項目には、次に選べる工夫の方向を指定してください。");
    }
    const usedFacts = entry.evidenceIds.flatMap((key) => {
      const fact = factsById.get(key);
      return fact ? [fact] : [];
    });
    if (editorial) {
      if (usedFacts.some(({ chartId }) => chartId != null && !entry.chartIds.includes(chartId))) {
        issue("invalid_chart", id, "選んだ根拠に対応するグラフを含めてください。");
      }
      const hasIntent = entry.adviceIntent != null && entry.adviceIntent !== "no-suggestion";
      if (entry.advice ? !hasIntent || usedFacts.length === 0 || id === "overall" || id === "highlight"
        : entry.adviceIntent != null || entry.reuseReason != null) {
        issue("invalid_advice_intent", id, "助言は根拠と方向があるときに記入してください。主な提案は「来週に向けて」に置いてください。");
      }
    }
    const repetition = repeatedAdvice(entry, usedFacts, history);
    if (repetition) issues.push(repetition);
    for (const fact of usedFacts) evidence.add(fact.id);
    for (const chart of entry.chartIds) charts.add(chart);
    sections.push(entry);
  }
  const report: StructuredReview | null = issues.length > 0 ? null : {
    version: 1, qualityVersion: 1, sections,
    ...(editorial ? { editorialVersion: 1 as const } : {}),
    charts: data.charts.filter(({ id }) => charts.has(id)),
    evidence: availableFacts.filter(({ id }) => evidence.has(id)),
  };
  return { issues, report };
}
