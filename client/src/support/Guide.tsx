import type { ReactNode } from "react";
import { Totomaru } from "../mascot/Totomaru";
import type { Mood } from "../mascot/types";

export function Guide({ children, mood = "normal", compact = false }: { children: ReactNode; mood?: Mood; compact?: boolean }) {
  return (
    <div className={compact ? "flex items-center gap-2" : "flex items-start gap-3"}>
      <div className={compact ? "size-10 shrink-0" : "h-14 w-14 shrink-0"}><Totomaru mood={mood} /></div>
      <div className={compact
        ? "rounded-xl bg-[var(--hold-panel)] px-3 py-2 text-sm leading-snug"
        : "rounded-2xl bg-[var(--surface-soft)] px-4 py-3 text-sm leading-relaxed"} role="status">
        {children}
      </div>
    </div>
  );
}
