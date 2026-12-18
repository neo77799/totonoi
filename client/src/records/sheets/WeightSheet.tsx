import { useState } from "react";
import { ScaleIcon } from "../../components/markers";
import { FIELDS } from "../action-fields";
import { fmtDate, fmtShortDate } from "../dates";
import type { WeightItem } from "../types";

/* ---------- 体重シート（ホームの体重ボタンから、今日の分をその場で記録） ---------- */
export function WeightSheet({
  date,
  initialKg,
  todayKg,
  previous,
  saving,
  error,
  onSave,
  onDelete,
  onClose,
}: {
  date: string;
  initialKg: number | null;
  todayKg: number | undefined;
  previous: WeightItem | null;
  saving: boolean;
  error: string;
  onSave: (kg: number) => void;
  onDelete: (() => void) | null;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initialKg != null ? String(initialKg) : "");
  const [localError, setLocalError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const step = (delta: number) => {
    const current = Number(value);
    if (!Number.isFinite(current) || value.trim() === "") return;
    setValue((Math.round((current + delta) * 10) / 10).toFixed(1));
    setLocalError("");
  };
  const submit = () => {
    const kg = Number(value);
    if (value.trim() === "" || !Number.isFinite(kg) || kg < 20 || kg > 300) {
      setLocalError("20〜300kgの範囲で入力してください。");
      return;
    }
    onSave(Math.round(kg * 10) / 10);
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center" role="dialog" aria-modal="true" aria-label="体重を記録">
      <button type="button" aria-label="閉じる" className="absolute inset-0 h-full w-full" onClick={onClose} />
      <form
        className="sheet-up relative max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[28px] bg-[var(--surface)] px-5 pt-5 pb-[calc(1.25rem_+_env(safe-area-inset-bottom))] sm:rounded-[28px]"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="mb-1 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <ScaleIcon size={24} />
            体重を記録
          </h2>
          <button type="button" aria-label="体重シートを閉じる" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-soft)] text-lg" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="mb-4 grid gap-0.5 text-sm text-[var(--dim)]">
          <p>{fmtDate(date)}</p>
          {todayKg != null ? <p>記録済み <strong className="tabular-nums">{todayKg} kg</strong></p>
            : previous && <p>前回 <strong className="tabular-nums">{previous.kg} kg</strong>（{fmtShortDate(previous.date)}）</p>}
        </div>

        <label className="mb-1 block text-sm font-bold" htmlFor="weight-kg">体重（kg）</label>
        <div className="flex items-stretch gap-2">
          <button
            type="button"
            aria-label="体重を0.1kg減らす"
            className="flex w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--mint-soft)] text-xl font-bold text-[var(--mint-deep)] transition active:scale-95"
            onClick={() => step(-0.1)}
          >
            −
          </button>
          <input
            id="weight-kg"
            aria-label="体重（kg）"
            type="number"
            inputMode="decimal"
            autoFocus
            {...FIELDS.setWeight.kg}
            step="0.1"
            placeholder="例：68.0"
            className="min-w-0 flex-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-3 text-center text-2xl font-bold"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setLocalError("");
            }}
          />
          <button
            type="button"
            aria-label="体重を0.1kg増やす"
            className="flex w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--mint-soft)] text-xl font-bold text-[var(--mint-deep)] transition active:scale-95"
            onClick={() => step(0.1)}
          >
            ＋
          </button>
        </div>

        {(localError || error) && (
          <p role="alert" className="mt-3 text-sm font-bold text-[var(--accent-deep)]">{localError || error}</p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="mt-4 w-full rounded-full bg-[var(--mint-deep)] py-4 text-base font-bold text-[var(--on-mint)] shadow-sm transition active:scale-[0.98] disabled:opacity-50"
        >
          {saving ? "保存中…" : "この体重で記録する"}
        </button>

        {onDelete && (
          <div className="mt-2 text-center">
            {confirmDelete ? (
              <div className="flex items-center justify-center gap-2 py-1 text-sm">
                <span>今日の体重記録を消しますか？</span>
                <button type="button" className="rounded-full bg-[var(--danger-action)] px-5 py-2.5 font-bold text-white" onClick={onDelete}>
                  消す
                </button>
                <button type="button" className="rounded-full bg-[var(--surface-soft)] px-5 py-2.5 font-bold" onClick={() => setConfirmDelete(false)}>
                  やめる
                </button>
              </div>
            ) : (
              <button type="button" className="px-4 py-2.5 text-sm text-[var(--dim)] underline" onClick={() => setConfirmDelete(true)}>
                今日の体重記録（{todayKg}kg）を消す
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
