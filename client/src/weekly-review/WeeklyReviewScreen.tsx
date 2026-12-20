import { useState } from "react";
import { Totomaru } from "../mascot/Totomaru";
import { fmtShortDate } from "../records/dates";
import type { Mode } from "../records/types";
import { StructuredWeeklyReview } from "./StructuredWeeklyReview";
import { useWeeklyReviews, type WeeklyReview } from "./useWeeklyReviews";
import { WeeklyReviewSetup } from "./WeeklyReviewSetup";

function periodLabel(start: string, end: string) {
  const startYear = start.slice(0, 4);
  const endYear = end.slice(0, 4);
  return `${startYear}年${fmtShortDate(start)}〜${startYear !== endYear ? `${endYear}年` : ""}${fmtShortDate(end)}`;
}

function weekEnd(weekStart: string) {
  const end = new Date(`${weekStart}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 6);
  return end.toISOString().slice(0, 10);
}

function ReportText({ review }: { review: WeeklyReview }) {
  return <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{review.body}</p>;
}

function PastReview({ review }: { review: WeeklyReview }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold tabular-nums">{periodLabel(review.weekStart, review.weekEnd)}</summary>
      <div className="pb-3">
        {review.structured ? open && <StructuredWeeklyReview report={review.structured} /> : (
          <>
            <p className="mb-3 whitespace-pre-wrap rounded-xl bg-[var(--surface-soft)] p-3 text-sm [overflow-wrap:anywhere]">{review.totomaruComment}</p>
            <ReportText review={review} />
          </>
        )}
      </div>
    </details>
  );
}

const card = "min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4";
const action = "min-h-11 rounded-xl bg-[var(--surface-soft)] px-4 text-sm font-bold disabled:opacity-60";

export function WeeklyReviewScreen({ mode }: { mode: Mode }) {
  const query = useWeeklyReviews(mode);
  const latestWeek = query.data?.pages[0]?.latestCompletedWeekStart;
  const reviews = query.data?.pages.flatMap((page) => page.reviews) ?? [];
  const [latest, ...history] = reviews;
  const latestWeekMissing = latest != null && latest.weekStart !== latestWeek;

  return (
    <div className="mt-4 grid min-w-0 gap-4" aria-label="週間総評の内容">
      {query.isPending && <p role="status" className={card}>週間総評を読み込んでいます…</p>}
      {!query.data && query.isError && <div className={card}>
        <p role="alert" className="text-sm font-bold">週間総評を読み込めませんでした。</p>
        <button type="button" className={`${action} mt-2`} onClick={() => void query.refetch()}>もう一度読み込む</button>
      </div>}
      {latestWeekMissing && <p className="px-1 text-sm text-[var(--dim)]">先週の総評はまだ届いていません。</p>}
      {latestWeek && (
        <section aria-labelledby="weekly-review-latest" className={card}>
          <h3 id="weekly-review-latest" className="font-bold">{latestWeekMissing ? "最新の総評" : "先週の総評"}</h3>
          <p className="mt-1 text-sm tabular-nums text-[var(--dim)]">{periodLabel(latest?.weekStart ?? latestWeek, latest?.weekEnd ?? weekEnd(latestWeek))}</p>
          {latest?.structured ? <StructuredWeeklyReview report={latest.structured} /> : latest ? (
            <div className="mt-4 space-y-4">
              <div className="flex min-w-0 items-start gap-3 rounded-xl bg-[var(--surface-soft)] p-3">
                <div className="size-12 shrink-0"><Totomaru mood="normal" /></div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold">ととまるからひとこと</h4>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{latest.totomaruComment}</p>
                </div>
              </div>
              <ReportText review={latest} />
            </div>
          ) : <p className="mt-3 text-sm text-[var(--dim)]">週間総評はまだありません。</p>}
        </section>
      )}
      {history.length > 0 && (
        <section aria-labelledby="weekly-review-history" className={card}>
          <h3 id="weekly-review-history" className="font-bold">過去の総評</h3>
          <ul className="mt-1 divide-y divide-[var(--border)]">
            {history.map((review) => (
              <li key={review.weekStart}><PastReview review={review} /></li>
            ))}
          </ul>
          {query.isFetchNextPageError && <p role="alert" className="mt-2 text-sm font-bold">過去の総評を読み込めませんでした。</p>}
          {query.hasNextPage && <button type="button" className={`${action} mt-2`} disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? "読み込み中…" : query.isFetchNextPageError ? "もう一度読み込む" : "もっと見る"}</button>}
        </section>
      )}
      {query.isSuccess && reviews.length === 0 && !query.hasNextPage && <WeeklyReviewSetup mode={mode} />}
    </div>
  );
}
