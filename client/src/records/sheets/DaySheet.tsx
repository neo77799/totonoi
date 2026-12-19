import { useEffect, useRef } from "react";
import { CrayonHeart, FlameIcon, ScaleIcon } from "../../components/markers";
import { fmtDate } from "../dates";
import { TimelineList } from "../TimelineList";
import { buildTimeline } from "../timeline";
import type { RecordItem, UrgeItem } from "../types";
import { dailyUrgeAverage } from "../urgeAverage";

export function DaySheet({
  date, isToday, records, urges, weight, holdLabel, onAddRecord, onAddUrge,
  onOpenWeight, onEdit, onEditUrge, onClose,
}: {
  date: string;
  isToday: boolean;
  records: RecordItem[];
  urges: UrgeItem[];
  weight: number | undefined;
  holdLabel?: string;
  onAddRecord: () => void;
  onAddUrge: () => void;
  onOpenWeight: () => void;
  onEdit: (record: RecordItem) => void;
  onEditUrge: (urge: UrgeItem) => void;
  onClose: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const dayItems = buildTimeline(records, urges);
  const urgeAverage = dailyUrgeAverage(urges);
  const hasSummary = records.length > 0 || urgeAverage != null || weight != null;

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true"
      aria-labelledby="calendar-day-heading">
      <button type="button" aria-label="閉じる" tabIndex={-1} className="absolute inset-0 h-full w-full" onClick={onClose} />
      <div className="sheet-up relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-[28px] bg-[var(--surface)] sm:rounded-[28px]">
        <header className="flex shrink-0 items-center justify-between gap-2 px-5 pt-4 pb-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="calendar-day-heading" ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">{fmtDate(date)}の記録</h2>
            {isToday && <span className="rounded-full bg-[var(--surface-soft)] px-2 py-0.5 text-xs font-bold">今日</span>}
          </div>
          <button type="button" aria-label="その日のシートを閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg" onClick={onClose}>×</button>
        </header>
        <div className="overflow-y-auto overscroll-contain px-5 pb-2">
          {holdLabel && <p className="mb-2 rounded-xl bg-[var(--hold-panel)] px-3 py-2 text-sm font-bold">{holdLabel}</p>}
          {hasSummary && (
            <dl className="mb-2 flex flex-wrap gap-2 rounded-xl bg-[var(--surface-soft)] px-3 py-2 text-xs">
              {records.length > 0 && <div className="flex items-center gap-1">
                <dt className="flex items-center gap-1"><CrayonHeart size={14} />ととのい</dt>
                <dd className="font-bold tabular-nums">{records.length}回</dd>
              </div>}
              {urgeAverage != null && <div className="flex items-center gap-1">
                <dt className="flex items-center gap-1"><FlameIcon size={14} />ほてほて平均</dt>
                <dd className="font-bold tabular-nums">Lv{urgeAverage}</dd>
              </div>}
              {weight != null && <div className="flex items-center gap-1">
                <dt className="flex items-center gap-1"><ScaleIcon size={14} />体重</dt>
                <dd className="font-bold tabular-nums">{weight} kg</dd>
              </div>}
            </dl>
          )}
          {dayItems.length > 0
            ? <TimelineList items={dayItems} onEdit={onEdit} onEditUrge={onEditUrge} />
            : !hasSummary && <p className="pb-3 text-sm text-[var(--dim)]">この日の記録はまだありません。</p>}
        </div>
        <div className="grid shrink-0 gap-2 border-t border-[var(--border)] px-5 pt-3 pb-[calc(1rem_+_env(safe-area-inset-bottom))]">
          <button type="button" className="min-h-11 rounded-xl bg-[var(--action)] px-3 py-2 font-bold text-[var(--action-ink)]" onClick={onAddRecord}>ととのいを追加</button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-[var(--flame-soft)] px-2 py-2 text-sm font-bold text-[var(--flame-ink)]" onClick={onAddUrge}>
              <FlameIcon size={16} />ほてほてを追加
            </button>
            <button type="button" className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-[var(--mint-soft)] px-2 py-2 text-sm font-bold text-[var(--mint-deep)]" onClick={onOpenWeight}>
              <ScaleIcon size={16} />{weight != null ? "体重を編集" : "体重を記録"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
