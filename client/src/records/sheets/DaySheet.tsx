import { useState } from "react";
import { dailyUrgeAverage } from "../urgeAverage";
import { FutureConfirm } from "../../components/FutureConfirm";
import { FlameIcon } from "../../components/markers";
import { fmtDate, localInputValue } from "../dates";
import { RecordFormFields } from "../RecordFormFields";
import { TimelineList } from "../TimelineList";
import { buildTimeline } from "../timeline";
import type { FormState, RecordItem, UrgeItem } from "../types";
import { PastRecordNotice } from "./PastRecordNotice";

/* ---------- その日のシート（日付タップで直接開く） ---------- */
/* 記録がない日はそのまま記録フォーム、ある日は一覧の下に追加フォームを同居させる。
   「＋この日に記録」の中間ボタンを挟まないのが肝心。 */
export function DaySheet({
  date,
  isToday,
  graphStartDate,
  records,
  urges,
  weight,
  holdLabel,
  initialForm,
  saving,
  error,
  onSave,
  onEdit,
  onEditUrge,
  onAddUrge,
  onDeleteWeight,
  onClose,
}: {
  date: string;
  isToday: boolean;
  graphStartDate: string | null;
  records: RecordItem[];
  urges: UrgeItem[];
  weight: number | undefined;
  holdLabel?: string;
  initialForm: FormState;
  saving: boolean;
  error: string;
  onSave: (f: FormState) => void;
  onEdit: (r: RecordItem) => void;
  onEditUrge: (u: UrgeItem) => void;
  onAddUrge: () => void;
  onDeleteWeight: () => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<FormState>(initialForm);
  const [futureOk, setFutureOk] = useState(false);
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  const hasRecords = records.length > 0;
  const isFuture = form.datetime > localInputValue(new Date());
  const dayItems = buildTimeline(records, urges);
  const urgeAverage = dailyUrgeAverage(urges);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label={`${fmtDate(date)}の記録`}>
      <button type="button" aria-label="閉じる" className="absolute inset-0 h-full w-full" onClick={onClose} />
      <div className="sheet-up relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-[28px] bg-[var(--surface)] sm:rounded-[28px]">
        <div className="flex items-center justify-between px-5 pt-5 pb-1">
          <h2 className="text-lg font-bold">
            {fmtDate(date)}
            {isToday && <span className="ml-2 rounded-full bg-[var(--surface-soft)] px-2 py-0.5 text-xs">今日</span>}
            {hasRecords && <span className="ml-2 text-sm font-bold text-[var(--dim)]">{records.length}回</span>}
          </h2>
          <button type="button" aria-label="その日のシートを閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg" onClick={onClose}>×</button>
        </div>
        <div className="overflow-y-auto px-5 pb-2">
          {holdLabel && <p className="my-2 rounded-xl bg-[var(--hold-panel)] px-3 py-2 text-sm font-bold">{holdLabel}</p>}
          {urgeAverage !== undefined && <p className="my-2 text-sm text-[var(--dim)]">ほてほて平均 <strong className="tabular-nums text-[var(--text)]">Lv{urgeAverage}</strong></p>}
          {dayItems.length > 0 ? (
            <>
              <TimelineList items={dayItems} onEdit={onEdit} onEditUrge={onEditUrge} />
              <h3 className="mt-3 mb-3 border-t border-[var(--border)] pt-4 font-bold">＋ もう1回追加</h3>
            </>
          ) : (
            <p className="mb-4 text-sm text-[var(--dim)]">この日はまだ記録がありません。そのまま記録できます。</p>
          )}
          <RecordFormFields form={form} set={set} idPrefix="day" />
          <PastRecordNotice datetime={form.datetime} startDate={graphStartDate} />
          {weight != null && (
            <div className="text-center">
              <button
                type="button"
                className="px-4 py-2.5 text-sm text-[var(--dim)] underline"
                onClick={() => { set({ weight: "", weightEdited: false }); onDeleteWeight(); }}
              >
                この日の体重記録（{weight}kg）を消す
              </button>
            </div>
          )}
        </div>
        <div className="pb-safe shrink-0 border-t border-[var(--border)] px-5 pt-3">
          {error && <p role="alert" className="mb-3 text-sm font-bold text-[var(--accent-deep)]">{error}</p>}
          {isFuture && <FutureConfirm checked={futureOk} onChange={setFutureOk} />}
          <button
            type="button"
            disabled={saving || !form.datetime || (isFuture && !futureOk)}
            className="w-full rounded-full bg-[var(--action)] py-4 text-base font-bold text-[var(--action-ink)] shadow-sm transition active:scale-[0.98] disabled:opacity-50"
            onClick={() => onSave(form)}
          >
            {saving ? "保存中…" : hasRecords ? "追加する" : "この日に記録する"}
          </button>
          <button
            type="button"
            className="mt-2 mb-4 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--flame-soft)] py-3.5 text-sm font-bold text-[var(--flame-ink)] transition active:scale-[0.98]"
            onClick={onAddUrge}
          >
            <FlameIcon size={18} />
            この日にほてほても記録する
          </button>
        </div>
      </div>
    </div>
  );
}
