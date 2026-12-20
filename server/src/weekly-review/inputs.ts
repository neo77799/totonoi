import { createHash } from "node:crypto";
import type { Dataset } from "../action-fields";
import { jstCalendarDay } from "../daily/day";
import { readGraphStartDate } from "../graph-settings";
import type { SupportDatabase } from "../support/database";
import { weeklyCharts } from "./charts";
import { editorialEvidence } from "./editorial-evidence";
import { buildEvidence } from "./evidence";
import { average, readWeeklyObservations } from "./observations";
import { completedWeek, type CompletedWeek } from "./week";

const weekMs = 7 * 86_400_000;
const snapshotId = (input: unknown) => createHash("sha256").update(JSON.stringify(input)).digest("hex");

export async function readWeeklyReviewInputs(db: SupportDatabase, dataset: Dataset, week: CompletedWeek, now: number) {
  const graphStart = await readGraphStartDate(db, dataset);
  const previousStart = jstCalendarDay(week.startMs - weekMs);
  const [current, previous] = await Promise.all([
    readWeeklyObservations(db, dataset, week, graphStart, now),
    /^\d{4}-/.test(previousStart)
      ? readWeeklyObservations(db, dataset, completedWeek(previousStart, now), graphStart, now)
      : Promise.resolve(null),
  ]);
  const holds = { achieved: 0, failed: 0, ended: 0 };
  for (const { status } of current.outcomes) holds[status]++;
  const { charts, catalog } = weeklyCharts(current, previous);
  const evidence = buildEvidence(current, charts, catalog);
  const ratingEligibility = new Map(evidence.rubric.map(({ id, ratings }) => [id, ratings.length > 0]));
  const inputs = {
    dataset, weekStart: week.weekStart, weekEnd: week.weekEnd,
    rhythmStartDate: current.rhythmStartDate,
    totonoiCount: current.periodRecords.length,
    hot: { count: current.hot.length, average: average(current.hot.map(({ level }) => level)) },
    weight: { count: current.weight.length, changeKg: current.weightChange },
    holds,
    counselingCount: current.counseling.length,
    dailyCheckInCount: current.checkIns.length,
    charts,
    catalog: catalog.map((group) => ({
      ...group,
      canRate: ratingEligibility.get(group.id) ?? false,
    })),
    ...evidence,
  };
  const basisId = snapshotId(inputs);
  const additions = editorialEvidence(current, previous);
  const editorialFacts = [...evidence.facts, ...additions.map(({ fact }) => fact)];
  const editorialRubric = evidence.rubric.map((entry) => {
    const summary = entry.id === "overall" || entry.id === "highlight" || entry.id === "reflection";
    return {
      ...entry,
      evidenceIds: [...entry.evidenceIds, ...additions
        .filter(({ sections }) => summary || sections.includes(entry.id)).map(({ fact }) => fact.id)],
    };
  });
  const editorial = { editorialVersion: 1 as const, editorialFacts, editorialRubric };
  return { ...inputs, basisId, ...editorial, editorialBasisId: snapshotId({ basisId, ...editorial }) };
}
