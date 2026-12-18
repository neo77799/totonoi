import type { Hold } from "../model";
import { useClock } from "../useSupport";

export function RestEntry({ hold, offset, onOpen, compact = false }: { hold: Hold; offset: number; onOpen: () => void; compact?: boolean }) {
  const now = useClock(offset, hold.status === "active");
  if (hold.status !== "active" || hold.deadline <= now) return null;

  return (
    <button type="button" aria-label="ひと息つきたい" onClick={onOpen}
      className={`flex min-h-11 w-full items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-left text-sm shadow-sm transition active:scale-[0.99] ${compact ? "py-1.5" : "mb-2 py-2.5"}`}>
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--mint-soft)] text-base text-[var(--mint-deep)]">☁</span>
      <span className="min-w-0">
        <span className="block font-bold">ひと息つきたい</span>
        {!compact && <span className="block text-xs text-[var(--dim)]">ととまると、少し休む</span>}
      </span>
      <span aria-hidden="true" className="ml-auto text-lg text-[var(--dim)]">›</span>
    </button>
  );
}
