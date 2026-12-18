import { useId, useRef, useState } from "react";
import { fmtDate } from "../records/dates";
import { calendarDayLabel, type CalendarDay } from "./calendarDay";
import { CalendarRecordMark } from "./CalendarRecordMark";
import { calendarHoldLabel, holdFailureLabel } from "./holdPeriods";

export function CalendarDayList({ days, today, selected, now, onSelect }: {
  days: readonly (CalendarDay | null)[];
  today: string;
  selected: string;
  now: number;
  onSelect: (date: string) => void;
}) {
  const list = days.filter((day): day is CalendarDay => day != null &&
    (day.count > 0 || day.weight !== undefined || day.urgeAverage !== undefined || day.failed)).reverse();
  const [draftDate, setDraftDate] = useState<string>();
  const formId = useId();
  const pickerButton = useRef<HTMLButtonElement>(null);
  const firstDay = days.find((day) => day != null)?.date;

  function togglePicker() {
    if (draftDate !== undefined) setDraftDate(undefined);
    else {
      const month = firstDay?.slice(0, 7);
      setDraftDate(selected.startsWith(`${month}-`) ? selected : today.startsWith(`${month}-`) ? today : firstDay ?? today);
    }
  }

  return (
    <section aria-label="日付リスト">
      <button ref={pickerButton} type="button" aria-expanded={draftDate !== undefined} aria-controls={draftDate !== undefined ? formId : undefined}
        className="min-h-11 w-full rounded-full bg-[var(--surface-soft)] px-4 text-sm font-bold" onClick={togglePicker}>
        日付を選んで記録
      </button>
      {draftDate !== undefined && (
        <form id={formId} className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          if (!draftDate) return;
          setDraftDate(undefined);
          pickerButton.current?.focus();
          onSelect(draftDate);
        }}>
          <label className="grid min-w-0 flex-1 gap-1 text-xs font-bold">
            記録する日付
            <input type="date" min="0001-01-01" max="9999-12-31" value={draftDate} onChange={(event) => setDraftDate(event.currentTarget.value)} required
              className="min-h-11 min-w-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 text-sm" />
          </label>
          <button type="submit" className="min-h-11 rounded-full bg-[var(--accent)] px-4 text-sm font-bold text-[var(--on-accent)]">開く</button>
        </form>
      )}
      {list.length > 0 ? (
        <ul className="mt-3 divide-y divide-[var(--border)]">
          {list.map((day) => {
            const isToday = day.date === today;
            const holdLabel = day.failed ? holdFailureLabel : calendarHoldLabel(day.holds, now);
            return (
              <li key={day.date}>
                <button type="button" aria-label={calendarDayLabel(day, isToday, now)} aria-current={isToday ? "date" : undefined} aria-pressed={day.date === selected}
                  onClick={() => onSelect(day.date)}
                  className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-2 py-2.5 text-left ${day.date === selected ? "bg-[var(--surface-soft)]" : ""}`}>
                  <span className="min-w-0 space-y-1">
                    <span className="block text-sm font-bold">{fmtDate(day.date)}{isToday && <span className="ml-1 text-xs text-[var(--accent-deep)]">今日</span>}</span>
                    <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-sm tabular-nums">
                      {day.count > 0 && <CalendarRecordMark count={day.count} />}
                      {day.weight !== undefined && <span className="break-all">{day.weight} kg</span>}
                      {day.urgeAverage !== undefined && <span className="text-[var(--dim)]">ほてほて平均 Lv{day.urgeAverage}</span>}
                    </span>
                    {holdLabel && <span className="block text-xs text-[var(--dim)]">{holdLabel}</span>}
                  </span>
                  <span aria-hidden="true" className="shrink-0 text-lg text-[var(--dim)]">›</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : <p className="py-7 text-center text-sm text-[var(--dim)]">この月にはまだ記録がありません。</p>}
    </section>
  );
}
