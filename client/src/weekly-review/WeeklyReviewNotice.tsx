import { useId, useLayoutEffect, useRef } from "react";
import { fmtShortDate } from "../records/dates";
import { Guide } from "../support/Guide";
import { primaryButton, secondaryButton } from "../support/model";
import type { WeeklyReviewNoticeData } from "./useWeeklyReviewNotice";

export function WeeklyReviewNotice({ notice, returnFocus, onRead, onClose }: {
  notice: WeeklyReviewNoticeData;
  returnFocus: HTMLElement | null;
  onRead: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const openingReport = useRef(false);
  const headingId = useId();
  const datesId = useId();
  const firstYear = notice.weekStart.slice(0, 4);
  const lastYear = notice.weekEnd.slice(0, 4);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (element.showModal) element.showModal();
    else element.open = true;
    heading.current?.focus({ preventScroll: true });
    return () => {
      if (element.close && element.open) element.close();
      if (!openingReport.current && returnFocus?.isConnected) {
        requestAnimationFrame(() => {
          if (returnFocus.isConnected && !document.querySelector("dialog[open]")) returnFocus.focus({ preventScroll: true });
        });
      }
    };
  }, [returnFocus]);

  return (
    <dialog ref={dialog} aria-labelledby={headingId} aria-describedby={datesId} aria-modal="true"
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[28px] bg-[var(--surface)] p-0 text-[var(--text)] backdrop:bg-black/35 sm:inset-0 sm:m-auto sm:max-w-md sm:rounded-[28px]"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <Guide mood="happy">
          <h2 ref={heading} id={headingId} tabIndex={-1} className="font-bold outline-none">先週の総評ができたよ。見てみる？</h2>
          <p id={datesId} className="mt-1 text-sm text-[var(--dim)]">
            {firstYear}年{fmtShortDate(notice.weekStart)}〜{firstYear !== lastYear && `${lastYear}年`}{fmtShortDate(notice.weekEnd)}
          </p>
        </Guide>
        <div className="mt-4 grid gap-2">
          <button type="button" className={primaryButton} onClick={() => {
            openingReport.current = true;
            onRead();
          }}>総評を見る</button>
          <button type="button" className={secondaryButton} onClick={onClose}>あとで</button>
        </div>
      </div>
    </dialog>
  );
}
