import { CrayonHeart } from "../components/markers";

export function CalendarRecordMark({ count }: { count: number }) {
  return (
    <span aria-hidden="true" className="inline-flex min-w-0 flex-wrap items-center justify-center gap-x-0.5 text-[var(--accent-deep)] sm:[&_svg]:size-5">
      <CrayonHeart size={14} />
      {count > 1 && <span className="min-w-0 break-all">×{count}</span>}
    </span>
  );
}
