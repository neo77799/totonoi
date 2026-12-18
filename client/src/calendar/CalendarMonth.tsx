import { WEEKDAYS } from "../records/labels";
import { calendarDayLabel, type CalendarDay } from "./calendarDay";
import { CalendarRecordMark, CalendarUrgeMark } from "./CalendarMarks";
import { isHoldActive } from "./holdPeriods";

export function CalendarMonth({ days, today, selected, now, onSelect }: {
  days: readonly (CalendarDay | null)[];
  today: string;
  selected: string;
  now: number;
  onSelect: (date: string) => void;
}) {
  return (
    <div aria-label="月表示">
      <div aria-hidden="true" className="grid grid-cols-7 gap-x-1 text-center text-sm font-bold text-[var(--dim)]">
        {WEEKDAYS.map((weekday, index) => (
          <span key={weekday} className={`py-1 ${index === 0
            ? "text-[color-mix(in_srgb,var(--accent-deep)_68%,var(--text))]"
            : index === 6 ? "text-[color-mix(in_srgb,var(--drop)_43%,var(--text))]" : ""}`}>
            {weekday}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((day, index) => {
          if (!day) return <div key={`blank-${index}`} aria-hidden="true" />;
          const isToday = day.date === today;
          const isSelected = day.date === selected;
          const hold = day.holds.find((candidate) => isHoldActive(candidate, now)) ?? day.holds[0];
          const joinsPrevious = hold && index % 7 !== 0 && days[index - 1]?.holds.some(({ id }) => id === hold.id);
          const joinsNext = hold && index % 7 !== 6 && days[index + 1]?.holds.some(({ id }) => id === hold.id);
          return (
            <button key={day.date} type="button"
              aria-label={calendarDayLabel(day, isToday, now)} aria-current={isToday ? "date" : undefined}
              aria-pressed={isSelected} onClick={() => onSelect(day.date)}
              className={`relative flex min-h-[4.75rem] min-w-0 flex-col items-center justify-center rounded-xl pb-2 pt-1 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-deep)] sm:min-h-24 ${
                isSelected ? "bg-[color-mix(in_srgb,var(--accent)_30%,var(--surface))]"
                  : day.count > 0 ? "bg-[var(--surface-soft)]" : ""
              } ${isToday ? "ring-2 ring-[var(--accent-deep)] ring-inset" : ""}`}>
              <span aria-hidden="true" className="grid w-full min-w-0 text-center text-[11px] font-bold leading-[14px] tracking-tight tabular-nums sm:text-sm sm:leading-[17px]">
                <span className={`flex items-center justify-center gap-0.5 text-sm leading-5 tracking-normal sm:text-base ${day.date > today && !isSelected ? "text-[var(--dim)]" : ""}`}>
                  {Number(day.date.slice(8))}
                  {day.failed && <span className="inline-grid size-2.5 shrink-0 place-items-center rounded-full border border-[var(--hold-line)] bg-[var(--surface)] text-[8px] leading-none sm:size-3.5 sm:text-[10px]">×</span>}
                </span>
                <span className="flex min-h-3.5 min-w-0 justify-center sm:min-h-[17px]">
                  {day.count > 0 && <CalendarRecordMark count={day.count} />}
                </span>
                <span className={`min-h-3.5 min-w-0 break-all sm:min-h-[17px] ${isSelected ? "" : "text-[var(--mint-deep)]"}`}>{day.weight}</span>
                <span className="flex min-h-3.5 min-w-0 justify-center sm:min-h-[17px]">
                  {day.urgeAverage !== undefined && <CalendarUrgeMark average={day.urgeAverage} />}
                </span>
              </span>
              {hold && <span aria-hidden="true" className={`pointer-events-none absolute bottom-0 h-[3px] ${
                isHoldActive(hold, now) ? "bg-[var(--hold-line)]" : "bg-[var(--hold-line-past)]"
              } ${joinsPrevious ? "-left-0.5" : "left-1 rounded-l-full"} ${joinsNext ? "-right-0.5" : "right-1 rounded-r-full"}`} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
