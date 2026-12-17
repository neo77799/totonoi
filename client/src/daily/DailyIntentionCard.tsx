import { useState } from "react";
import { fmtShortDate } from "../records/dates";
import { DAILY_INTENTIONS, intentionAnswers, intentionLabels, type DailyIntention } from "./model";

export function DailyIntentionCard({ consultationDate, calendarDate, intention, busy, error, onChange }: {
  consultationDate: string;
  calendarDate: string;
  intention: DailyIntention | null;
  busy: boolean;
  error?: string;
  onChange: (value: DailyIntention) => void;
}) {
  const [editing, setEditing] = useState(false);
  if (intention == null) return null;

  return (
    <section aria-label="今日の予定" className="mt-2 mb-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="text-[var(--dim)]">
          今日の予定{consultationDate !== calendarDate && <span>（{fmtShortDate(consultationDate)}）</span>}
        </span>
        <span className="rounded-full bg-[var(--mint-soft)] px-2.5 py-1 text-xs font-bold text-[var(--mint-deep)]">
          {intentionLabels[intention]}
        </span>
        <button type="button" className="ml-auto min-h-11 rounded-full px-2 font-bold" aria-label="今日の予定を変更"
          aria-expanded={editing} disabled={busy} onClick={() => setEditing(!editing)}>
          {editing ? "閉じる" : "変更"}
        </button>
      </div>
      {editing && (
        <div role="group" aria-label="予定の変更" className="mb-1 flex flex-wrap gap-2">
          {DAILY_INTENTIONS.map((value) => (
            <button key={value} type="button" aria-pressed={intention === value} disabled={busy}
              className="min-h-11 rounded-full bg-[var(--surface-soft)] px-3 text-sm font-bold aria-pressed:bg-[var(--mint-soft)] disabled:opacity-50"
              onClick={() => {
                setEditing(false);
                if (value !== intention) onChange(value);
              }}>{intentionAnswers[value]}</button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="pb-2 text-sm text-[var(--accent-deep)]">{error}</p>}
    </section>
  );
}
