import { CrayonHeart, FlameIcon } from "../components/markers";

export function CalendarRecordMark({ count }: { count: number }) {
  return (
    <span aria-hidden="true" className="inline-flex min-w-0 flex-wrap items-center justify-center gap-x-0.5 text-[var(--selected-ink)] sm:[&_svg]:size-5">
      <CrayonHeart size={14} />
      {count > 1 && <span className="min-w-0 break-all">×{count}</span>}
    </span>
  );
}

export function CalendarUrgeMark({ average }: { average: string }) {
  return (
    <span aria-hidden="true" className="inline-flex items-center justify-center gap-x-0.5 text-[var(--flame-ink)]">
      <FlameIcon size={14} />
      {average}
    </span>
  );
}
