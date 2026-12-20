import { jstCalendarDay } from "../daily/day";
import { average, type WeeklyObservations } from "./observations";
import type { EvidenceFact, SectionId } from "./quality-contract";
import type { ReviewChart } from "./structured";

type Score = -1 | 0 | 1;
const selfRating = (value: number): Score => value >= 4 ? 1 : value <= 2 ? -1 : 0;
const validRating = (value: number | null): value is number => value != null && Number.isInteger(value) && value >= 1 && value <= 5;
const fixedMethods = ["おてて", "おもちゃ", "ゆめの中で", "なかよし", "おくち"];
type Rating = { evidenceId: string; stars: number[] };
type ChartGroup = { id: SectionId; chartIds: string[] };

function availableStars(scores: readonly Score[]) {
  if (scores.length < 2) return [];
  if (scores.every((score) => score === 1)) return scores.length >= 3 ? [4, 5] : [4];
  if (scores.every((score) => score === -1)) return scores.length >= 3 ? [1, 2] : [2];
  return [3];
}

export function chartEvidence(charts: ReviewChart[]) {
  const facts: EvidenceFact[] = [];
  for (const chart of charts) {
    chart.series.forEach(({ label, values }, seriesIndex) => {
      values.forEach((value, column) => {
        const caption = chart.labels[column];
        if (value == null || caption == null) return;
        const id = `${chart.id}:${seriesIndex}:${column}`;
        const conceptual = chart.id === "intention-days";
        facts.push({ id, chartId: chart.id, label: `${chart.title}・${caption}`, unit: conceptual ? "" : chart.unit,
          values: conceptual ? [1] : [value], valueLabels: [label] });
      });
    });
  }
  return facts;
}

export function buildEvidence(current: WeeklyObservations, charts: ReviewChart[], groups: ChartGroup[]) {
  const facts = chartEvidence(charts);
  const idsByChart = new Map<string, string[]>();
  for (const { id, chartId } of facts) {
    if (chartId) idsByChart.set(chartId, [...(idsByChart.get(chartId) ?? []), id]);
  }
  const ratingFacts = new Map<SectionId, Rating[]>();
  const special = new Map<SectionId, string[]>();

  const add = (sections: SectionId[], id: string, label: string, unit: string,
    values: number[], valueLabels: string[], stars: number[]) => {
    facts.push({ id, label, unit, values, valueLabels });
    for (const section of sections) {
      special.set(section, [...(special.get(section) ?? []), id]);
      if (stars.length > 0) ratingFacts.set(section, [...(ratingFacts.get(section) ?? []), { evidenceId: id, stars }]);
    }
  };
  const addRatings = (section: SectionId, id: string, label: string, scores: Score[], unit = "件") => {
    if (scores.length === 0) return;
    add([section], id, label, unit,
      [scores.length, scores.filter((score) => score === 1).length, scores.filter((score) => score === -1).length],
      ["評価がある数", "良い方の根拠", "見直す方の根拠"], availableStars(scores));
  };
  if (current.periodRecords.length > 0) {
    const daysWithRecord = new Set(current.periodRecords.map(({ time }) => jstCalendarDay(time.getTime()))).size;
    add(["pace"], "weekly-pace", "今週のととのい記録", "",
      [current.periodRecords.length, daysWithRecord, current.days.filter(current.rhythmDayCovered).length],
      ["記録回数（回）", "記録のあった日（日）", "集計対象（日）"], []);
  }
  const hotMean = average(current.hot.map(({ level }) => level));
  if (hotMean != null) {
    add(["hot"], "weekly-hot", "今週のほてほて", "", [
      current.hot.length, hotMean, new Set(current.hot.map(({ time }) => jstCalendarDay(time.getTime()))).size,
    ], ["入力件数（件）", "入力値の週平均（段階）", "入力のあった日（日）"], []);
  }
  if (current.weight.length > 0) {
    const measured = current.weight.map(({ kg }) => kg);
    add(["weight"], "weekly-weight", "今週の体重測定", "", [measured.length, Math.min(...measured), Math.max(...measured)],
      ["測定（日）", "週内の最小値（kg）", "週内の最大値（kg）"], []);
  }

  const pleasures = current.periodRecords.map(({ pleasure }) => pleasure).filter(validRating);
  addRatings("ratings", "rated-pleasure", "本人が記録した気持ちよさ（4〜5／1〜2）", pleasures.map(selfRating));
  fixedMethods.forEach((method, index) => {
    const matched = current.periodRecords.filter((record) => record.method === method).map(({ pleasure }) => pleasure).filter(validRating);
    addRatings("methods", `rated-method-${index}`, `${method}と、同じ記録の気持ちよさ（4〜5／1〜2）`, matched.map(selfRating));
  });

  const days = current.days.map((date) => current.counseling.filter(({ time }) => jstCalendarDay(time) === date));
  const moods = days.flatMap((day) => {
    const mood = average(day.map((entry) => entry.mood).filter(validRating));
    return mood == null ? [] : [selfRating(mood)];
  });
  addRatings("mood", "rated-mood", "本人が記録した気分の日平均（4以上／2以下）", moods, "日");

  const rest = days.flatMap((day) => {
    const scores = day.flatMap(({ sleep, fatigue }): Score[] => {
      if (!validRating(sleep) || !validRating(fatigue)) return [];
      return [sleep >= 4 && fatigue <= 2 ? 1 : sleep <= 2 && fatigue >= 4 ? -1 : 0];
    });
    if (scores.length === 0) return [];
    const first = scores[0];
    return [first != null && scores.every((score) => score === first) ? first : 0];
  });
  addRatings("rest", "rated-rest-pair", "同じ相談で睡眠・疲れを入力した日（睡眠4以上・疲れ2以下／睡眠2以下・疲れ4以上が一致した日）", rest, "日");

  const judged = current.outcomes.filter(({ status }) => status !== "ended");
  const achieved = judged.filter(({ status }) => status === "achieved").length;
  if (judged.length > 0) add(["holds"], "rated-hold-goals", "本人が設定したおあずけ期間の結果", "件",
    [judged.length, achieved, judged.length - achieved], ["結果を確認できた数", "期間の達成", "期間内に記録"],
    judged.length === 1 ? [3] : availableStars(judged.map(({ status }) => status === "achieved" ? 1 : -1)));

  const matched = current.checkIns.filter(({ day, intention }) => intention === "yes" && current.checkInActual(day) === 1).length;
  if (matched > 0) add(["intention", "pace"], "paired-plan-record", "予定ありと記録ありを同じ相談日で確認", "日",
    [matched], ["両方の入力があった日"], matched >= 2 ? [3] : []);

  const allRating = [...new Map([...ratingFacts.values()].flat().map((rating) => [rating.evidenceId, rating])).values()];
  const specialIds = [...new Set([...special.values()].flat())];
  const rubric = groups.map(({ id, chartIds }) => {
    const summary = id === "overall" || id === "highlight" || id === "reflection";
    const evidenceIds = [...chartIds.flatMap((chart) => idsByChart.get(chart) ?? []), ...(summary ? specialIds : special.get(id) ?? [])];
    return { id, evidenceIds, ratings: summary ? allRating : ratingFacts.get(id) ?? [] };
  });
  return { qualityVersion: 1 as const, facts, rubric };
}
