import { useState } from "react";
import { FutureConfirm } from "../../components/FutureConfirm";
import { SaveError } from "../../support/SaveError";
import { localInputValue } from "../dates";
import { RecordFormFields } from "../RecordFormFields";
import type { FormState } from "../types";
import { PastRecordNotice } from "./PastRecordNotice";
import { RecordSheetClose } from "./RecordSheetClose";

export function RecordSheet({
  title,
  subtitle,
  graphStartDate,
  initial,
  saving,
  error,
  onSave,
  onDelete,
  returnToDay,
  onClose,
}: {
  title: string;
  subtitle?: string;
  graphStartDate: string | null;
  initial: FormState;
  saving: boolean;
  error: string;
  onSave: (f: FormState) => void;
  onDelete: (() => void) | null;
  returnToDay: boolean;
  onClose: () => void;
}) {
  const [form, setForm] = useState<FormState>(initial);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [futureOk, setFutureOk] = useState(false);
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  const isFuture = form.datetime > localInputValue(new Date());

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="閉じる" className="absolute inset-0 h-full w-full" onClick={onClose} />
      <div className="sheet-up relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-[28px] bg-[var(--surface)] sm:rounded-[28px]">
        <div className="flex items-center justify-between px-5 pt-5 pb-1">
          <h2 className="text-lg font-bold">{title}</h2>
          <RecordSheetClose returnToDay={returnToDay} closeLabel="シートを閉じる" onClose={onClose} />
        </div>
        <div className="overflow-y-auto px-5 pb-2">
          {subtitle && <p className="mb-4 text-sm text-[var(--dim)]">{subtitle}</p>}
          <RecordFormFields form={form} set={set} idPrefix="rec" startWithDetailsClosed={returnToDay && initial.id == null} />
          <PastRecordNotice datetime={form.datetime} startDate={graphStartDate} />
        </div>
        <div className="pb-safe shrink-0 border-t border-[var(--border)] px-5 pt-3">
          {error && <div className="mb-3"><SaveError message={error} /></div>}
          {isFuture && <FutureConfirm checked={futureOk} onChange={setFutureOk} />}
          <button
            type="button"
            disabled={saving || !form.datetime || (isFuture && !futureOk)}
            className="mb-2 w-full rounded-full bg-[var(--action)] py-4 text-base font-bold text-[var(--action-ink)] shadow-sm transition active:scale-[0.98] disabled:opacity-50"
            onClick={() => onSave(form)}
          >
            {saving ? "保存中…" : "保存する"}
          </button>
          {onDelete && (
            <div className="mt-1 text-center">
              {confirmDelete ? (
                <div className="flex items-center justify-center gap-2 py-1 text-sm">
                  <span>本当に消しますか？</span>
                  <button type="button" className="rounded-full bg-[var(--danger-action)] px-5 py-2.5 font-bold text-white" onClick={onDelete}>消す</button>
                  <button type="button" className="rounded-full bg-[var(--surface-soft)] px-5 py-2.5 font-bold" onClick={() => setConfirmDelete(false)}>やめる</button>
                </div>
              ) : (
                <button type="button" className="px-4 py-2.5 text-sm text-[var(--dim)] underline" onClick={() => setConfirmDelete(true)}>この記録を消す</button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
