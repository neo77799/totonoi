import { CrayonCircle, CrayonHeart, FlameIcon } from "../components/markers";
import { fmtDate } from "../records/dates";
import { WEEKDAYS } from "../records/labels";
import type { RecordItem, UrgeItem } from "../records/types";

export function CalendarScreen({
  today, selected, monthCursor, calendarCells, byDate, urgesByDate, weightByDate, onToday, onMoveMonth, onSelect,
}: {
  today: string;
  selected: string;
  monthCursor: { y: number; m: number };
  calendarCells: (string | null)[];
  byDate: Map<string, RecordItem[]>;
  urgesByDate: Map<string, UrgeItem[]>;
  weightByDate: Map<string, number>;
  onToday: () => void;
  onMoveMonth: (delta: number) => void;
  onSelect: (key: string) => void;
}) {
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
          return (
            <button
              key={key}
              type="button"
              aria-label={`${fmtDate(key)}${isToday ? " 今日" : ""}${count ? ` ととのい${count}回` : ""}${urgeCount ? ` ソワソワ${urgeCount}回` : ""}${hasWeight ? " 体重記録あり" : ""}`}
              aria-pressed={isSelected}
              onClick={() => onSelect(key)}
              className={`flex aspect-square flex-col items-center justify-center gap-0.5 rounded-2xl text-[15px] transition active:scale-95 ${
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
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-center text-sm text-[var(--dim)]">日付をタップすると、そのまま記録できます。</p>
      <ul aria-label="マークの意味" className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-bold text-[var(--dim)]">
        <li className="flex items-center gap-1"><CrayonHeart count={2} onAccent={false} />ととのった日（多いほど重なる）</li>
        <li className="flex items-center gap-1"><FlameIcon size={17} />ソワソワした日</li>
        <li className="flex items-center gap-1"><CrayonCircle color="#4fbfa0" size={14} />体重記録</li>
        <li className="flex items-center gap-1"><CrayonCircle color="#f27d9d" size={16} />今日</li>
      </ul>
    </section>
  );
}
