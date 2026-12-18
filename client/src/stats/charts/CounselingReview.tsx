import { useState } from "react";
import { counselingQuestions } from "../../counseling/questions";
import type { CounselingEntry } from "../../counseling/useCounseling";
import { inRange, type Range } from "../reviewData";
import { RankTimeline } from "./RankTimeline";

export function CounselingReview({ entries, range, period }: { entries: readonly CounselingEntry[]; range: Range; period: string }) {
  const [field, setField] = useState<keyof Omit<CounselingEntry, "id" | "recordedAt">>("mood");
  const question = counselingQuestions.find((question) => question.key === field)!;
  const current = entries.filter((entry) => inRange(entry.recordedAt, range));
  const points = current.flatMap((entry) => {
    const value = entry[field];
    return value == null ? [] : [{ id: entry.id, time: entry.recordedAt, value }];
  });
  return (
    <section aria-label="今日のようすの振り返り" className="mt-4 grid gap-4">
      <label className="flex flex-wrap items-center gap-2 px-1 text-sm font-bold">
        振り返る項目
        <select value={field} className="min-h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3"
          onChange={(event) => {
            const choice = counselingQuestions.find((question) => question.key === event.target.value);
            if (choice) setField(choice.key);
          }}>
          {counselingQuestions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <RankTimeline key={field} title={question.label} points={points} range={range} singleAsCard
        description={`${period}・入力 ${points.length}件 / 全 ${current.length}件`} labels={question.labels} color="var(--hold-line)" />
    </section>
  );
}
