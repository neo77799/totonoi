import type { ReactNode } from "react";
import { Totomaru } from "../mascot/Totomaru";
import type { Mood } from "../mascot/types";

export function Guide({ children, mood = "normal" }: { children: ReactNode; mood?: Mood }) {
  return (
    <div className="flex items-start gap-3">
      <div className="h-14 w-14 shrink-0"><Totomaru mood={mood} /></div>
      <div className="rounded-2xl bg-[var(--surface-soft)] px-4 py-3 text-sm leading-relaxed" role="status">
        {children}
      </div>
    </div>
  );
}
