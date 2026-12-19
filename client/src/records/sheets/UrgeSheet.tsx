import { useState } from "react";
import { FutureConfirm } from "../../components/FutureConfirm";
import { FlameIcon } from "../../components/markers";
import { localInputValue } from "../dates";
import { URGE_LABELS } from "../labels";
import type { UrgeFormState } from "../types";
import { PastRecordNotice } from "./PastRecordNotice";
import { RecordSheetClose } from "./RecordSheetClose";

export function UrgeSheet({
  initial,
  graphStartDate,
  saving,
  error,
  onPick,
  onDelete,
  returnToDay,
  onClose,
}: {
  initial: UrgeFormState;
  graphStartDate: string | null;
  saving: boolean;
  error: string;
  onPick: (level: number, datetime: string) => void;
  onDelete: (() => void) | null;
  returnToDay: boolean;
  onClose: () => void;
}) {
  const [datetime, setDatetime] = useState(initial.datetime);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [futureOk, setFutureOk] = useState(false);
  const editing = initial.id != null;
  const isFuture = datetime > localInputValue(new Date());
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label="ほてほてを記録">
      <button type="button" aria-label="閉じる" className="absolute inset-0 h-full w-full" onClick={onClose} />
      <div className="sheet-up pb-safe relative w-full max-w-md rounded-t-[28px] bg-[var(--surface)] p-5 sm:rounded-[28px]">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <FlameIcon size={24} />
            {editing ? "ほてほて記録を編集" : returnToDay ? "ほてほてを追加" : "今ほてほてしてる"}
          </h2>
          <RecordSheetClose returnToDay={returnToDay} closeLabel="ほてほてシートを閉じる" onClose={onClose} />
        </div>
        <p className="mb-4 text-sm text-[var(--dim)]">
          {editing ? "度合いを選び直すと保存されます。" : "どれくらい？ 炎をタップするとそのまま記録されます。"}
        </p>

        {initial.showDatetime && (
          <>
            <label className="mb-1 block text-sm font-bold" htmlFor="urge-datetime">いつ</label>
            <input
              id="urge-datetime"
              aria-label="いつ"
              type="datetime-local"
              className="mb-4 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5"
              value={datetime}
              onChange={(e) => setDatetime(e.target.value)}
            />
          </>
        )}

        <PastRecordNotice datetime={datetime} startDate={graphStartDate} />
        {isFuture && <FutureConfirm checked={futureOk} onChange={setFutureOk} />}
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((level) => (
            <button
              key={level}
              type="button"
              disabled={saving || !datetime || (isFuture && !futureOk)}
              aria-label={`ほてほて度 ${level}（${URGE_LABELS[level] ?? ""}）で記録`}
              className="flex flex-col items-center gap-1 rounded-3xl bg-[var(--flame-soft)] py-3 transition active:scale-95 disabled:opacity-50"
              onClick={() => onPick(level, datetime)}
            >
              <FlameIcon size={20 + level * 4} />
              <span className="text-sm font-bold text-[var(--flame-ink)]">{level}</span>
              <span className="text-[11px] font-bold text-[var(--dim)]">{URGE_LABELS[level]}</span>
            </button>
          ))}
        </div>

        {error && <p role="alert" className="mt-3 text-sm font-bold text-[var(--accent-deep)]">{error}</p>}

        {onDelete && (
          <div className="mt-4 text-center">
            {confirmDelete ? (
              <div className="flex items-center justify-center gap-2 text-sm">
                <span>本当に消しますか？</span>
                <button type="button" className="rounded-full bg-[var(--danger-action)] px-5 py-2.5 font-bold text-white" onClick={onDelete}>
                  消す
                </button>
                <button type="button" className="rounded-full bg-[var(--surface-soft)] px-5 py-2.5 font-bold" onClick={() => setConfirmDelete(false)}>
                  やめる
                </button>
              </div>
            ) : (
              <button type="button" className="px-4 py-2.5 text-sm text-[var(--dim)] underline" onClick={() => setConfirmDelete(true)}>
                この記録を消す
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
