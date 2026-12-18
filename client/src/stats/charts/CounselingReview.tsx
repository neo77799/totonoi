import { useState } from "react";
import { counselingQuestions } from "../../counseling/questions";
import type { CounselingEntry } from "../../counseling/useCounseling";
import { inRange, ratingLevels, type Range } from "../reviewData";
import { RankTimeline } from "./RankTimeline";

export function CounselingReview({ entries, range, period }: { entries: readonly CounselingEntry[]; range: Range; period: string }) {
  const [field, setField] = useState<keyof Omit<CounselingEntry, "id" | "recordedAt">>("mood");
  const question = counselingQuestions.find((question) => question.key === field)!;
  const current = entries.filter((entry) => inRange(entry.recordedAt, range));
  const counts: Record<(typeof ratingLevels)[number], number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const points = current.flatMap((entry) => {
    const value = ratingLevels.find((level) => entry[field] === level);
    if (value === undefined) return [];
    counts[value]++;
    return [{ id: entry.id, time: entry.recordedAt, value }];
  });
  const breakdown = points.length > 1 && (
    <div className="mt-4">
      <h4 className="mb-2 text-sm font-bold">回答の内訳</h4>
      <ul className="grid gap-1.5 text-xs sm:text-sm">
        {ratingLevels.map((level) => (
          <li key={level} className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]">
            <span>{question.labels[level - 1]}</span>
            <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-[var(--surface-soft)]">
              <span className="block h-full rounded-full bg-[var(--hold-line)]" style={{ width: counts[level] / points.length * 100 + "%" }} />
            </span>
            <span className="whitespace-nowrap text-right tabular-nums">{counts[level]}件</span>
          </li>
        ))}
      </ul>
    </div>
  );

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
      <RankTimeline key={field} title={question.label} points={points} range={range} overview={breakdown}
        description={period + "・回答 " + points.length + "件・未回答 " + (current.length - points.length) + "件"}
        labels={question.labels} color="var(--hold-line)" />
    </section>
  );
}
