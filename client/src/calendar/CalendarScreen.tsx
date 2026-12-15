import { CrayonCircle, CrayonHeart, FlameIcon } from "../components/markers";
import { fmtDate } from "../records/dates";
import { WEEKDAYS } from "../records/labels";
import type { RecordItem, UrgeItem } from "../records/types";
import type { Hold } from "../support/model";
import { useClock } from "../support/useSupport";
import { calendarHoldLabel, failedHoldDays, holdFailureLabel, holdsOnDay, isHoldActive } from "./holdPeriods";

function HoldFailureMark({ onDay = false }: { onDay?: boolean }) {
  return (
    <span aria-hidden="true" className={`${onDay ? "pointer-events-none absolute right-1 bottom-0.5" : ""} inline-grid size-3.5 place-items-center rounded-full border border-[var(--hold-line)] bg-[var(--surface)] text-[11px] leading-none font-bold text-[var(--text)]`}>×</span>
  );
}

export function CalendarScreen({
  today, selected, monthCursor, calendarCells, byDate, urgesByDate, weightByDate, holds, offset, onToday, onMoveMonth, onSelect, onOpenHistory,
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
  onToday: () => void;
  onMoveMonth: (delta: number) => void;
  onSelect: (key: string) => void;
  onOpenHistory: () => void;
}) {
  const now = useClock(offset, holds.some((hold) => hold.status === "active"));
  const dayHolds = calendarCells.map((key) => key ? holdsOnDay(key, holds) : []);
  const failedDays = failedHoldDays(holds);
  return (
    <section aria-label="カレンダー" className="mt-4 rounded-[28px] bg-[var(--surface)] p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" aria-label="前の月" className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg font-bold" onClick={() => onMoveMonth(-1)}>
          ‹
        </button>
        <h2 className="text-lg font-bold">
          {monthCursor.y}年{monthCursor.m + 1}月
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded-full bg-[var(--surface-soft)] px-4 py-2.5 text-sm font-bold"
            onClick={onToday}
          >
            今日
          </button>
          <button type="button" aria-label="次の月" className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg font-bold" onClick={() => onMoveMonth(1)}>
            ›
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-sm font-bold text-[var(--dim)]">
        {WEEKDAYS.map((w, i) => (
          <div key={w} className={`py-1 ${i === 0 ? "text-[var(--accent-deep)]" : i === 6 ? "text-[var(--drop)]" : ""}`}>
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {calendarCells.map((key, i) => {
          if (!key) return <div key={`blank-${i}`} aria-hidden="true" />;
          const count = byDate.get(key)?.length ?? 0;
          const urgeCount = urgesByDate.get(key)?.length ?? 0;
          const hasWeight = weightByDate.has(key);
          const isToday = key === today;
          const isSelected = key === selected;
          const isFuture = key > today;
          const periods = dayHolds[i] ?? [];
          const hold = periods.find((period) => isHoldActive(period, now)) ?? periods[0];
          const joinsPrevious = i % 7 !== 0 && dayHolds[i - 1]?.some((period) => period.id === hold?.id);
          const joinsNext = i % 7 !== 6 && dayHolds[i + 1]?.some((period) => period.id === hold?.id);
          const holdLabel = calendarHoldLabel(periods, now);
          const failed = failedDays.has(key);
          return (
            <button
              key={key}
              type="button"
              aria-label={`${fmtDate(key)}${isToday ? " 今日" : ""}${count ? ` ととのい${count}回` : ""}${urgeCount ? ` ほてほて${urgeCount}回` : ""}${hasWeight ? " 体重記録あり" : ""}${holdLabel ? ` ${holdLabel}` : ""}${failed ? ` ${holdFailureLabel}` : ""}`}
              aria-pressed={isSelected}
              onClick={() => onSelect(key)}
              className={`relative flex aspect-square flex-col items-center justify-center gap-0.5 rounded-2xl ${failed ? "pb-3" : "pb-1"} text-[15px] transition active:scale-95 ${
                isSelected
                  ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]"
                  : count > 0
                    ? "bg-[var(--surface-soft)] font-bold"
                    : isFuture
                      ? "text-[var(--dim)]"
                      : "text-[var(--text)]"
              } ${isToday ? (isSelected ? "ring-2 ring-white ring-inset" : "ring-2 ring-[var(--accent)] ring-inset") : ""}`}
            >
              <span className="relative flex items-center justify-center">
                {isToday && (
                  <span className="absolute" aria-hidden="true">
                    <CrayonCircle color={isSelected ? "#ffffff" : "#f27d9d"} size={30} />
                  </span>
                )}
                <span className="relative">{Number(key.slice(8))}</span>
              </span>
              <span className="flex h-6 items-center gap-1" aria-hidden="true">
                {count > 0 && <CrayonHeart count={count} onAccent={isSelected} />}
                {urgeCount > 0 && (
                  <span className="inline-flex items-center">
                    <FlameIcon size={19} onAccent={isSelected} />
                    {urgeCount >= 2 && (
                      <span className={`text-[10px] leading-none font-bold ${isSelected ? "text-white" : "text-[var(--flame-deep)]"}`}>
                        ×{urgeCount}
                      </span>
                    )}
                  </span>
                )}
                {hasWeight && <CrayonCircle color={isSelected ? "#ffffff" : "#4fbfa0"} size={15} />}
              </span>
              {hold && <span aria-hidden="true" className={`pointer-events-none absolute bottom-0 h-[3px] ${isHoldActive(hold, now) ? "bg-[var(--hold-line)]" : "bg-[var(--hold-line-past)]"} ${
                joinsPrevious ? "-left-0.5" : "left-1 rounded-l-full"
              } ${joinsNext ? "-right-0.5" : "right-1 rounded-r-full"}`} />}
              {failed && <HoldFailureMark onDay />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-center text-sm text-[var(--dim)]">日付をタップすると、そのまま記録できます。</p>
      <button type="button" onClick={onOpenHistory}
        className="mt-3 min-h-11 w-full rounded-full bg-[var(--surface-soft)] px-4 text-sm font-bold">
        履歴を探す
      </button>
      <ul aria-label="マークの意味" className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-bold text-[var(--dim)]">
        <li className="flex items-center gap-1"><CrayonHeart count={2} onAccent={false} />ととのった日（多いほど重なる）</li>
        <li className="flex items-center gap-1"><FlameIcon size={17} />ほてほてした日</li>
        <li className="flex items-center gap-1"><CrayonCircle color="#4fbfa0" size={14} />体重記録</li>
        <li className="flex items-center gap-1"><CrayonCircle color="#f27d9d" size={16} />今日</li>
        {holds.length > 0 && <li className="flex items-center gap-1"><span aria-hidden="true" className="h-[3px] w-4 rounded-full bg-[var(--hold-line)]" />おあずけ期間</li>}
        {failedDays.size > 0 && <li className="flex items-center gap-1"><HoldFailureMark />{holdFailureLabel}</li>}
      </ul>
    </section>
  );
}
