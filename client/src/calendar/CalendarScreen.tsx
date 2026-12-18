import { useMemo } from "react";
import { CrayonHeart, FlameIcon } from "../components/markers";
import type { RecordItem, UrgeItem } from "../records/types";
import type { Hold } from "../support/model";
import { useClock } from "../support/useSupport";
import { dailyUrgeAverage } from "../records/urgeAverage";
import type { CalendarDay } from "./calendarDay";
import { CalendarDayList } from "./CalendarDayList";
import { CalendarMonth } from "./CalendarMonth";
import { failedHoldDays, holdFailureLabel, holdsOnDay } from "./holdPeriods";

const viewLabels = { month: "月表示", list: "リスト" } as const;
export type CalendarView = keyof typeof viewLabels;

export function CalendarScreen({
  today, selected, monthCursor, calendarCells, byDate, urgesByDate, weightByDate, holds, offset, view,
  onToday, onMoveMonth, onSelect, onView, onOpenHistory,
}: {
  today: string;
  selected: string;
  monthCursor: { y: number; m: number };
  calendarCells: (string | null)[];
  byDate: Map<string, RecordItem[]>;
  urgesByDate: Map<string, UrgeItem[]>;
  weightByDate: Map<string, number>;
  holds: readonly Hold[];
  offset: number;
  view: CalendarView;
  onToday: () => void;
  onMoveMonth: (delta: number) => void;
  onSelect: (date: string) => void;
  onView: (view: CalendarView) => void;
  onOpenHistory: () => void;
}) {
  const now = useClock(offset, holds.some((hold) => hold.status === "active"));
  const days = useMemo(() => {
    const failed = failedHoldDays(holds);
    return calendarCells.map((date): CalendarDay | null => date == null ? null : {
      date,
      count: byDate.get(date)?.length ?? 0,
      weight: weightByDate.get(date),
      urgeAverage: dailyUrgeAverage(urgesByDate.get(date)),
      holds: holdsOnDay(date, holds),
      failed: failed.has(date),
    });
  }, [byDate, calendarCells, holds, urgesByDate, weightByDate]);

  return (
    <section aria-label="カレンダー" className="mt-4 rounded-[28px] bg-[var(--surface)] px-2 py-4 shadow-sm sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <button type="button" aria-label="前の月" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg font-bold" onClick={() => onMoveMonth(-1)}>
          ‹
        </button>
        <h2 aria-live="polite" className="whitespace-nowrap text-base font-bold sm:text-lg">{monthCursor.y}年{monthCursor.m + 1}月</h2>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button type="button" className="min-h-11 rounded-full bg-[var(--surface-soft)] px-3 text-sm font-bold" onClick={onToday}>今日</button>
          <button type="button" aria-label="次の月" className="flex size-11 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg font-bold" onClick={() => onMoveMonth(1)}>
            ›
          </button>
        </div>
      </div>
      <div className="mx-1 mb-3 grid grid-cols-2 gap-1 rounded-2xl bg-[var(--surface-soft)] p-1" role="group" aria-label="カレンダーの表示形式">
        {(Object.keys(viewLabels) as CalendarView[]).map((option) => (
          <button key={option} type="button" aria-pressed={view === option} onClick={() => onView(option)}
            className={`min-h-11 rounded-xl px-2 text-sm font-bold ${view === option ? "bg-[var(--selected)] text-[var(--selected-ink)]" : ""}`}>
            {viewLabels[option]}
          </button>
        ))}
      </div>
      {view === "month" ? (
        <>
          <CalendarMonth days={days} today={today} selected={selected} now={now} onSelect={onSelect} />
          <ul aria-label="マークの意味" className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[var(--dim)]">
            <li className="flex items-center gap-1"><CrayonHeart size={14} />ととのい</li>
            <li>体重（kg）</li>
            <li className="flex items-center gap-1"><FlameIcon size={14} />ほてほての日平均</li>
            {days.some((day) => day?.holds.length) && (
              <li className="flex items-center gap-1"><span aria-hidden="true" className="h-[3px] w-4 rounded-full bg-[var(--hold-line)]" />おあずけ期間</li>
            )}
            {days.some((day) => day?.failed) && <li><span aria-hidden="true">× </span>{holdFailureLabel}</li>}
          </ul>
        </>
      ) : (
        <div className="px-1">
          <CalendarDayList key={`${monthCursor.y}-${monthCursor.m}`} days={days} today={today} selected={selected} now={now} onSelect={onSelect} />
        </div>
      )}
      <button type="button" onClick={onOpenHistory} className="mt-3 min-h-11 w-full rounded-full bg-[var(--surface-soft)] px-4 text-sm font-bold">
        履歴を探す
      </button>
    </section>
  );
}
