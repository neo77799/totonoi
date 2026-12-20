import { jstCalendarDay } from "../daily/day";
import { average, nearestTenth, type WeeklyObservations } from "./observations";
import { sectionId, type ReviewChart, type SectionId } from "./structured";

const weekdays = ["月", "火", "水", "木", "金", "土", "日"];
const levels = [1, 2, 3, 4, 5];
const levelDomain: [number, number] = [1, 5];
const methods = ["おてて", "おもちゃ", "ゆめの中で", "なかよし", "おくち"];
const holdLabels = ["達成", "記録して終了", "途中で終了"];
const holdStatuses = ["achieved", "failed", "ended"] as const;
const durationLabels = ["5分まで", "5分超〜15分", "15分超〜30分", "30分超〜60分", "60分超"];
const holdDurationLabels = ["1日まで", "1日超〜3日", "3日超〜7日", "7日超"];
const types = [
  ["BODY", "からだ"], ["MIND", "こころ"], ["URGE", "ほてほて"], ["HOLD", "おあずけ"], ["TODAY", "今日のようす"], [null, "未入力"],
] as const;

function histogram(values: readonly number[], upper: readonly number[]) {
  const counts = Array.from({ length: upper.length + 1 }, () => 0);
  for (const value of values) {
    const bound = upper.findIndex((limit) => value <= limit);
    const index = bound < 0 ? upper.length : bound;
    counts[index] = (counts[index] ?? 0) + 1;
  }
  return counts;
}

function groupDays<T>(days: readonly string[], rows: readonly T[], dayOf: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const date = dayOf(row);
    const group = groups.get(date);
    if (group) group.push(row);
    else groups.set(date, [row]);
  }
  return days.map((date) => groups.get(date) ?? []);
}

const valuesFor = <T>(rows: readonly T[], get: (row: T) => number | null) =>
  rows.flatMap((row) => { const value = get(row); return value == null ? [] : [value]; });

export function weeklyCharts(current: WeeklyObservations, previous: WeeklyObservations | null) {
  const charts: ReviewChart[] = [];
  const idsBySection = new Map<SectionId, string[]>();
  const add = (category: SectionId, id: string, title: string, kind: ReviewChart["kind"], unit: string,
    labels: string[], series: ReviewChart["series"], domain?: [number, number]) => {
    charts.push({ id, title, kind, unit, labels, series, ...(domain ? { domain } : {}) });
    const ids = idsBySection.get(category);
    if (ids) ids.push(id);
    else idsBySection.set(category, [id]);
  };
  const { days, periodRecords, hot, weight, counseling, checkIns, outcomes, measured, estimatedMinutes, holdCoveredHours } = current;
  const byRecordDay = groupDays(days, periodRecords, ({ time }) => jstCalendarDay(time.getTime()));
  const byHotDay = groupDays(days, hot, ({ time }) => jstCalendarDay(time.getTime()));
  const byCounselingDay = groupDays(days, counseling, ({ time }) => jstCalendarDay(time));
  if (periodRecords.length > 0) {
    add("pace", "pace-days", "曜日ごとのととのい", "bar", "回", weekdays,
      [{ label: "ととのい", values: days.map((day, index) => current.rhythmDayCovered(day) ? byRecordDay[index]?.length ?? 0 : null) }]);
  }
  if (hot.length > 0) {
    add("hot", "hot-level-days", "ほてほての日平均", "line", "段階", weekdays,
      [{ label: "日平均", values: byHotDay.map((points) => average(points.map(({ level }) => level))) }], levelDomain);
    add("hot", "hot-count-days", "ほてほての入力件数", "bar", "件", weekdays,
      [{ label: "記録", values: days.map((day, index) => current.rhythmDayCovered(day) ? byHotDay[index]?.length ?? 0 : null) }]);
  }
  for (const [id, label] of [["pleasure", "気持ちよさ"], ["amount", "量"]] as const) {
    const values = valuesFor(periodRecords, (row) => row[id]).filter((value) => levels.includes(value));
    if (values.length > 0) {
      add("ratings", `${id}-levels`, `${label}の内訳`, "bar", "件", levels.map(String),
        [{ label, values: levels.map((level) => values.filter((value) => value === level).length) }]);
    }
  }
  const enteredMethods = periodRecords.flatMap(({ method }) => method == null || method.trim() === "" ? [] : [method]);
  if (enteredMethods.length > 0) {
    add("methods", "method-counts", "方法の内訳", "bar", "件", [...methods, "そのほか"],
      [{ label: "方法", values: [...methods.map((name) => enteredMethods.filter((method) => method === name).length),
        enteredMethods.filter((method) => !methods.includes(method)).length] }]);
  }
  if (periodRecords.some(({ partner }) => partner != null)) {
    add("methods", "partner-counts", "だれとの内訳", "bar", "件", ["じぶんで", "あいてと", "未入力"],
      [{ label: "だれと", values: (["self", "partner", null] as const).map((code) => periodRecords.filter(({ partner }) => code === partner).length) }]);
  }
  if (measured.length || estimatedMinutes.length) {
    add("duration", "duration-buckets", "ととのい時間の分布", "bar", "件", durationLabels, [
      ...(measured.length ? [{ label: "タイマーで計測", values: histogram(measured.map(({ minutes }) => minutes), [5, 15, 30, 60]) }] : []),
      ...(estimatedMinutes.length ? [{ label: "入力した目安", values: histogram(estimatedMinutes, [5, 15, 30, 60]) }] : []),
    ]);
  }
  if (measured.length > 0) {
    const measuredByDay = groupDays(days, measured, ({ day }) => day);
    add("duration", "duration-cooldown", "計測時間とそのうちのクールダウン", "bar", "分", weekdays, [
      { label: "計測時間", values: measuredByDay.map((rows) => rows.length > 0
        ? nearestTenth(rows.reduce((total, row) => total + row.minutes, 0)) : null) },
      { label: "うちクールダウン", values: measuredByDay.map((rows) => rows.length > 0
        ? nearestTenth(rows.reduce((total, row) => total + row.cooldown, 0)) : null) },
    ]);
  }
  if (holdCoveredHours.some((hours) => hours > 0)) {
    add("holds", "hold-covered-days", "曜日ごとのおあずけ時間", "bar", "時間", weekdays,
      [{ label: "おあずけ中だった時間", values: holdCoveredHours }], [0, 24]);
  }
  if (outcomes.length > 0) {
    add("holds", "hold-outcomes", "おあずけの結果", "bar", "件", holdLabels,
      [{ label: "結果", values: holdStatuses.map((status) => outcomes.filter((hold) => hold.status === status).length) }]);
    add("holds", "hold-duration", "終了したおあずけの長さ", "bar", "件", holdDurationLabels, holdStatuses.flatMap((status, index) => {
      const hours = outcomes.filter((outcome) => outcome.status === status).map((outcome) => outcome.hours);
      return hours.length ? [{ label: holdLabels[index] ?? status, values: histogram(hours, [24, 72, 168]) }] : [];
    }));
  }
  for (const [id, label, category] of [
    ["mood", "気分", "mood"], ["sleep", "睡眠", "rest"], ["fatigue", "疲れ", "rest"],
  ] as const) {
    const values = byCounselingDay.map((rows) => average(valuesFor(rows, (row) => row[id])));
    if (values.some((value) => value != null)) {
      add(category, `${id}-days`, `${label}の日平均`, "dot", "段階", weekdays, [{ label, values }], levelDomain);
    }
  }
  if (weight.length > 0) {
    const measuredWeights = weight.map(({ kg }) => kg);
    const low = Math.min(...measuredWeights);
    const high = Math.max(...measuredWeights);
    const padding = Math.max(0.25, (high - low) * 0.12);
    const domain: [number, number] = [Math.floor((low - padding) * 10) / 10, Math.ceil((high + padding) * 10) / 10];
    add("weight", "weight-days", "体重の実測値", "line", "kg", weekdays,
      [{ label: "体重", values: days.map((day) => weight.find(({ date }) => date === day)?.kg ?? null) }], domain);
  }
  const decisions = days.map((day) => checkIns.find((row) => row.day === day)?.intention ?? null);
  if (decisions.some((decision) => decision !== null)) {
    add("intention", "intention-days", "今日の予定と実際の記録", "dot", "", weekdays, [
      { label: "予定あり", values: decisions.map((value) => value === "yes" ? 3 : null) },
      { label: "予定なし", values: decisions.map((value) => value === "no" ? 2 : null) },
      { label: "未定", values: decisions.map((value) => value === "undecided" ? 1 : null) },
      { label: "実際に記録あり", values: days.map((day) => current.checkInActual(day) === 1 ? 4 : null) },
      { label: "実際に記録なし", values: days.map((day) => current.checkInActual(day) === 0 ? 0 : null) },
    ], [0, 4]);
  }
  if (counseling.length > 0 || checkIns.length > 0) {
    add("counseling", "counseling-days", "相談の保存件数", "bar", "件", weekdays, [
      { label: "ととまる相談", values: byCounselingDay.map((rows) => rows.length) },
      { label: "毎日の相談", values: days.map((day) => Number(checkIns.some((entry) => entry.day === day))) },
    ]);
    if (counseling.length > 0) {
      add("counseling", "counseling-topics", "相談のテーマ", "bar", "件", types.map(([, label]) => label),
        [{ label: "テーマ", values: types.map(([code]) => counseling.filter(({ topic }) => topic === code).length) }]);
    }
  }
  if (previous) {
    const comparable: { label: string; values: [number, number] }[] = [];
    if (current.days.every(current.rhythmDayCovered) && previous.days.every(previous.rhythmDayCovered)
      && (periodRecords.length || previous.periodRecords.length)) {
      comparable.push({ label: "ととのい", values: [previous.periodRecords.length, periodRecords.length] });
    }
    if (counseling.length || previous.counseling.length) {
      comparable.push({ label: "相談", values: [previous.counseling.length, counseling.length] });
    }
    if (comparable.length > 0) {
      add("comparison", "compare-counts", "前週と今週の件数", "bar", "件", comparable.map(({ label }) => label),
        [{ label: "前週", values: comparable.map(({ values }) => values[0]) },
          { label: "今週", values: comparable.map(({ values }) => values[1]) }]);
    }
    if (current.days.every(current.rhythmDayCovered) && previous.days.every(previous.rhythmDayCovered)
      && hot.length > 0 && previous.hot.length > 0) {
      add("comparison", "compare-hot", "ほてほての週平均", "dot", "段階", ["前週", "今週"],
        [{ label: "週平均", values: [average(previous.hot.map(({ level }) => level)), average(hot.map(({ level }) => level))] }], levelDomain);
    }
    if (current.weightChange != null && previous.weightChange != null) {
      add("comparison", "compare-weight", "週内の体重の変化", "bar", "kg", ["前週", "今週"],
        [{ label: "最初と最後の差", values: [previous.weightChange, current.weightChange] }]);
    }
  }
  const allCurrent = charts.filter(({ id }) => !id.startsWith("compare-")).map(({ id }) => id);
  return {
    charts,
    catalog: sectionId.options.map((id) => {
      const chartIds = id === "overall" || id === "highlight" || id === "reflection" ? allCurrent : idsBySection.get(id) ?? [];
      const canRate = id === "intention"
        ? days.some((day, index) => decisions[index] != null && current.checkInActual(day) != null)
        : chartIds.length > 0;
      return { id, chartIds, canRate };
    }),
  };
}
