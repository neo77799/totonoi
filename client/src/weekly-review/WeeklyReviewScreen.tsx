import { useLayoutEffect, useRef, useState, type Ref } from "react";
import { Totomaru } from "../mascot/Totomaru";
import { fmtShortDate } from "../records/dates";
import type { Mode } from "../records/types";
import { StructuredWeeklyReview, WeeklyReviewStars } from "./StructuredWeeklyReview";
import { useWeeklyReview, useWeeklyReviews, type WeeklyReview } from "./useWeeklyReviews";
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

function ReviewBody({ review }: { review: WeeklyReview }) {
  if (review.structured) return <StructuredWeeklyReview report={review.structured} comment={review.totomaruComment} />;
  return (
    <div className="mt-4 space-y-4">
      <div className="flex min-w-0 items-start gap-3 rounded-xl bg-[var(--surface-soft)] p-3">
        <div className="size-12 shrink-0"><Totomaru mood="normal" /></div>
        <div className="min-w-0">
          <h4 className="text-sm font-bold">ととまるからひとこと</h4>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{review.totomaruComment}</p>
        </div>
      </div>
      <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{review.body}</p>
    </div>
  );
}

const card = "min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4";
const action = "min-h-11 rounded-xl bg-[var(--surface-soft)] px-4 text-sm font-bold disabled:opacity-60";

type Page = { kind: "latest" } | { kind: "archive" } | { kind: "detail"; weekStart: string };

function ReviewArchive({ reviews, onOpen }: { reviews: WeeklyReview[]; onOpen: (weekStart: string) => void }) {
  const months = new Map<string, WeeklyReview[]>();
  for (const review of reviews) {
    const month = review.weekStart.slice(0, 7);
    const rows = months.get(month);
    if (rows) rows.push(review);
    else months.set(month, [review]);
  }
  return [...months].map(([month, rows]) => (
    <div key={month} className="mt-3">
      <h4 className="border-b border-[var(--border)] pb-1 text-sm font-bold tabular-nums text-[var(--dim)]">
        {month.slice(0, 4)}年{Number(month.slice(5))}月
      </h4>
      <ul className="divide-y divide-[var(--border)]">
        {rows.map((review) => {
          const stars = review.structured?.sections.find(({ id }) => id === "overall")?.stars;
          return <li key={review.weekStart}>
            <button type="button" data-week-start={review.weekStart}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md py-2 text-left text-sm font-bold tabular-nums"
              onClick={() => onOpen(review.weekStart)}>
              <span>{fmtShortDate(review.weekStart)}〜{fmtShortDate(review.weekEnd)}</span>
              <span className="flex shrink-0 items-center gap-2">
                {stars != null && <WeeklyReviewStars value={stars} />}<span aria-hidden="true">›</span>
              </span>
            </button>
          </li>;
        })}
      </ul>
    </div>
  ));
}

function ReadError({ children, onRetry }: { children: string; onRetry: () => void }) {
  return <div className="mt-3">
    <p role="alert" className="text-sm font-bold">{children}</p>
    <button type="button" className={`${action} mt-2`} onClick={onRetry}>もう一度読み込む</button>
  </div>;
}

export function WeeklyReviewScreen({ mode, initialWeekStart }: { mode: Mode; initialWeekStart?: string }) {
  const [page, setPage] = useState<Page>(() => initialWeekStart ? { kind: "detail", weekStart: initialWeekStart } : { kind: "latest" });
  const heading = useRef<HTMLHeadingElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const archiveButton = useRef<HTMLButtonElement>(null);
  const archivePosition = useRef<{ weekStart: string; scrollY: number } | null>(null);
  const latestPosition = useRef<number | null>(null);
  const query = useWeeklyReviews(mode);
  const detail = useWeeklyReview(mode, page.kind === "detail" ? page.weekStart : undefined);
  const latestWeek = query.data?.pages[0]?.latestCompletedWeekStart;
  const reviews = query.data?.pages.flatMap((page) => page.reviews) ?? [];
  const [latest, ...history] = reviews;
  const latestWeekMissing = latest != null && latest.weekStart !== latestWeek;

  useLayoutEffect(() => {
    if (page.kind === "latest") {
      if (latestPosition.current != null) {
        window.scrollTo({ top: latestPosition.current, behavior: "instant" });
        (archiveButton.current ?? heading.current)?.focus({ preventScroll: true });
        latestPosition.current = null;
      }
      return;
    }
    if (page.kind === "archive" && archivePosition.current) {
      const { weekStart, scrollY } = archivePosition.current;
      archivePosition.current = null;
      const row = root.current?.querySelector<HTMLButtonElement>(`[data-week-start="${weekStart}"]`);
      if (row) {
        window.scrollTo({ top: scrollY, behavior: "instant" });
        row.focus({ preventScroll: true });
        return;
      }
    }
    heading.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  }, [page]);

  const headingProps: { ref: Ref<HTMLHeadingElement>; tabIndex: number; className: string } = {
    ref: heading, tabIndex: -1, className: "scroll-mt-4 font-bold",
  };

  if (page.kind === "detail") return (
    <div className="mt-4" aria-label="週間総評の詳細">
      <section aria-labelledby="weekly-review-detail" className={card}>
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="weekly-review-detail" {...headingProps}>この週の総評</h3>
          <button type="button" className={action} onClick={() => setPage({ kind: "archive" })}>
            {archivePosition.current ? "履歴に戻る" : "過去の総評"}
          </button>
        </header>
        {detail.isPending && <p role="status" className="mt-3 text-sm">この週の総評を読み込んでいます…</p>}
        {detail.isError && <ReadError onRetry={() => void detail.refetch()}>この週の総評を読み込めませんでした。</ReadError>}
        {detail.isSuccess && (detail.data.review ? <>
          <p className="mt-1 text-sm tabular-nums text-[var(--dim)]">{periodLabel(detail.data.review.weekStart, detail.data.review.weekEnd)}</p>
          <ReviewBody key={page.weekStart} review={detail.data.review} />
        </> : <p className="mt-3 text-sm text-[var(--dim)]">この週の総評は見つかりませんでした。</p>)}
      </section>
    </div>
  );

  if (page.kind === "archive") return (
    <div ref={root} className="mt-4" aria-label="週間総評の履歴">
      <section aria-labelledby="weekly-review-history" className={card}>
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="weekly-review-history" {...headingProps}>過去の総評</h3>
          <button type="button" className={action} onClick={() => {
            latestPosition.current ??= window.scrollY;
            setPage({ kind: "latest" });
          }}>最新の総評に戻る</button>
        </header>
        {query.isPending && <p role="status" className="mt-3 text-sm">過去の総評を読み込んでいます…</p>}
        {!query.data && query.isError && <ReadError onRetry={() => void query.refetch()}>過去の総評を読み込めませんでした。</ReadError>}
        {query.isSuccess && history.length === 0 && <p className="mt-3 text-sm text-[var(--dim)]">過去の総評はまだありません。</p>}
        <ReviewArchive reviews={history} onOpen={(weekStart) => {
          archivePosition.current = { weekStart, scrollY: window.scrollY };
          setPage({ kind: "detail", weekStart });
        }} />
        {query.isFetchNextPageError && <p role="alert" className="mt-2 text-sm font-bold">過去の総評を読み込めませんでした。</p>}
        {query.hasNextPage && <button type="button" className={`${action} mt-2`} disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? "読み込み中…" : query.isFetchNextPageError ? "もう一度読み込む" : "もっと見る"}</button>}
      </section>
    </div>
  );

  return (
    <div className="mt-4 grid min-w-0 gap-4" aria-label="週間総評の内容">
      {query.isPending && <p role="status" className={card}>週間総評を読み込んでいます…</p>}
      {!query.data && query.isError && <div className={card}><ReadError onRetry={() => void query.refetch()}>週間総評を読み込めませんでした。</ReadError></div>}
      {latestWeekMissing && <p className="px-1 text-sm text-[var(--dim)]">先週の総評はまだ届いていません。</p>}
      {latestWeek && (
        <section aria-labelledby="weekly-review-latest" className={card}>
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="weekly-review-latest" {...headingProps}>{latestWeekMissing ? "最新の総評" : "先週の総評"}</h3>
            {latest && <button ref={archiveButton} type="button" className={action} onClick={() => {
              latestPosition.current = window.scrollY;
              setPage({ kind: "archive" });
            }}>過去の総評</button>}
          </header>
          <p className="mt-1 text-sm tabular-nums text-[var(--dim)]">{periodLabel(latest?.weekStart ?? latestWeek, latest?.weekEnd ?? weekEnd(latestWeek))}</p>
          {latest ? <ReviewBody key={latest.weekStart} review={latest} /> : <p className="mt-3 text-sm text-[var(--dim)]">週間総評はまだありません。</p>}
        </section>
      )}
      {query.isSuccess && reviews.length === 0 && !query.hasNextPage && <WeeklyReviewSetup mode={mode} />}
    </div>
  );
}
