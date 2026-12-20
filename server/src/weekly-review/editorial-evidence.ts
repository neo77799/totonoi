import { jstCalendarDay } from "../daily/day";
import { average, type WeeklyObservations } from "./observations";
import type { EvidenceFact, SectionId } from "./quality-contract";

const weekdays = ["月", "火", "水", "木", "金", "土", "日"];
type EditorialFact = { fact: EvidenceFact; sections: SectionId[] };

function peakDays(week: WeeklyObservations) {
  const dates = week.periodRecords.map(({ time }) => jstCalendarDay(time.getTime()));
  const counts = week.days.map((day) => dates.filter((date) => date === day).length);
  const max = Math.max(...counts);
  return {
    max,
    weekdays: max > 0 ? weekdays.filter((_, index) => counts[index] === max).map((day) => `${day}曜`) : [],
  };
}

function paceComparison(current: WeeklyObservations, previous: WeeklyObservations): EditorialFact[] {
  if (!current.days.every(current.rhythmDayCovered) || !previous.days.every(previous.rhythmDayCovered)) return [];
  const before = previous.periodRecords.length;
  const after = current.periodRecords.length;
  if (before === 0 && after === 0) return [];
  const sections: SectionId[] = ["pace", "comparison"];
  const total: EditorialFact = { sections, fact: {
    id: "editorial-pace-week-change", label: "前週と今週のととのい記録回数", unit: "回",
    values: [before, after], valueLabels: ["前週", "今週"],
    summary: `ととのいの記録は、前週が${before}回、今週が${after}回。両週とも集計対象は7日です。`,
  } };
  const previousPeak = peakDays(previous);
  const currentPeak = peakDays(current);
  if (previousPeak.max === 0 || currentPeak.max === 0) return [total];
  const peak: EditorialFact = { sections, fact: {
    id: "editorial-pace-peak-days", label: "前週と今週で、記録が最も多い曜日", unit: "回",
    values: [previousPeak.max, currentPeak.max],
    valueLabels: [`前週の${previousPeak.weekdays.join("・")}`, `今週の${currentPeak.weekdays.join("・")}`],
    summary: `記録がいちばん多かったのは、前週が${previousPeak.weekdays.join("・")}（各${previousPeak.max}回）、今週が${currentPeak.weekdays.join("・")}（各${currentPeak.max}回）。`,
  } };
  return [total, peak];
}

export function editorialEvidence(current: WeeklyObservations, previous: WeeklyObservations | null): EditorialFact[] {
  const comparison = previous ? paceComparison(current, previous) : [];
  const pairs = current.counseling.flatMap(({ time, sleep, fatigue }) => {
    if (sleep == null || fatigue == null || ![1, 2, 3, 4, 5].includes(sleep) || ![1, 2, 3, 4, 5].includes(fatigue)) return [];
    return [{ date: jstCalendarDay(time), sleep, fatigue }];
  });
  const rest: EditorialFact[] = current.days.flatMap((date, index) => {
    const responses = pairs.filter((pair) => pair.date === date);
    const sleep = average(responses.map((response) => response.sleep));
    const fatigue = average(responses.map((response) => response.fatigue));
    if (sleep == null || fatigue == null) return [];
    const day = `${weekdays[index]}曜`;
    const scope = responses.length === 1 ? "同じ相談1件" : `両方を答えた${responses.length}件の平均`;
    return [{ sections: ["rest"], fact: {
      id: `editorial-rest-pair-${index}`, label: `${day}の相談でそろった睡眠と疲れ`, unit: "",
      values: [sleep, fatigue, responses.length], valueLabels: ["睡眠（段階）", "疲れ（段階）", "両方を入力（件）"],
      summary: `${day}は、${scope}で睡眠${sleep}、疲れ${fatigue}。`,
    } }];
  });
  return [...comparison, ...rest];
}
