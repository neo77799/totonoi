import { useLayoutEffect, useRef, useState } from "react";
import { allowsOtomo, emptyOtomo } from "../../../server/src/record-companion";
import { RankPicker } from "../components/ranks";
import { otomoLabel } from "../otomo/model";
import { useOtomo } from "../otomo/OtomoProvider";
import { FIELDS } from "./action-fields";
import { CompanionChoices, PartnerChoices } from "./companion/CompanionChoices";
import { ShopDetailsFields } from "./companion/ShopDetailsFields";
import { localInputValue } from "./dates";
import { EstimatedMinutesField } from "./EstimatedMinutesField";
import { ALL_METHODS, METHODS_PARTNER, METHODS_SELF } from "./labels";
import type { FormState } from "./types";

function methodChipClass(selected: boolean) {
  return `min-h-11 rounded-full px-5 py-2.5 text-sm font-bold transition ${selected
    ? "bg-[var(--selected)] text-[var(--selected-ink)]" : "bg-[var(--surface-soft)] text-[var(--text)]"}`;
}

export function RecordFormFields({
  form,
  set,
  idPrefix,
  startWithDetailsClosed = false,
}: {
  form: FormState;
  set: (patch: Partial<FormState>) => void;
  idPrefix: string;
  startWithDetailsClosed?: boolean;
}) {
  const { items, loading, failed } = useOtomo();
  const showOtomo = allowsOtomo(form.partner);
  const visible = items.filter((item) => !item.hidden);
  const currentLabel = otomoLabel(form);
  const showEstimatedMinutes = !form.hasMeasurement && (form.partner === "partner" || Boolean(form.estimatedMinutes));
  const currentValue = form.otomoId && visible.some((item) => item.id === form.otomoId && item.name === currentLabel)
    ? form.otomoId : currentLabel ? "saved" : "";
  const methods = form.partner === "partner" ? METHODS_PARTNER : METHODS_SELF;
  const [customMethodOpen, setCustomMethodOpen] = useState(() => Boolean(form.method) && !methods.includes(form.method));
  const customMethodField = useRef<HTMLDivElement>(null);
  const revealCustomMethod = useRef(false);
  useLayoutEffect(() => {
    if (!customMethodOpen || !revealCustomMethod.current) return;
    revealCustomMethod.current = false;
    customMethodField.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [customMethodOpen]);
  const hasDetails =
    (showOtomo && currentLabel !== "") ||
    form.amount != null ||
    form.pleasure != null ||
    form.weight.trim() !== "" ||
    form.memo.trim() !== "";
  const [detailsOpen, setDetailsOpen] = useState(!startWithDetailsClosed && hasDetails);
  const isFuture = form.datetime > localInputValue(new Date());
  return (
    <>
      <label className="mb-1 block text-sm font-bold" htmlFor={`${idPrefix}-datetime`}>いつ</label>
      <input
        id={`${idPrefix}-datetime`}
        aria-label="いつ"
        type="datetime-local"
        className="mb-2 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5"
        value={form.datetime}
        onChange={(e) => {
          const datetime = e.target.value;
          set(datetime.slice(0, 10) === form.datetime.slice(0, 10)
            ? { datetime } : { datetime, weight: "", weightEdited: false });
        }}
      />
      {isFuture && (
        <p role="alert" className="mb-3 rounded-2xl bg-[var(--test-bg)] px-3 py-2 text-sm font-bold text-[var(--test-text)]">
          未来の日時になっています。保存前に確認をお願いします。
        </p>
      )}

      <p className="mb-1 text-sm font-bold">だれと</p>
      <div className="mb-4 space-y-3">
        <PartnerChoices value={form.partner} onChange={(partner) => {
          const nextMethods = partner === "partner" ? METHODS_PARTNER : METHODS_SELF;
          const method = !customMethodOpen && ALL_METHODS.includes(form.method) && !nextMethods.includes(form.method) ? "" : form.method;
          set({
            partner, method, companionKind: partner === "partner" ? form.companionKind : null,
            ...(!allowsOtomo(partner) && showOtomo ? emptyOtomo : {}),
          });
        }} />
        {form.partner === "partner" && <CompanionChoices value={form.companionKind} onChange={(companionKind) => set({ companionKind })} />}
        {form.partner === "partner" && form.companionKind === "shop" && (
          <ShopDetailsFields editingRecord={form.id != null} value={form.shopDetails} onChange={(shopDetails) => set({ shopDetails })} />
        )}
      </div>

      {showEstimatedMinutes && (
        <EstimatedMinutesField id={`${idPrefix}-estimate`} value={form.estimatedMinutes ?? ""}
          onChange={(estimatedMinutes) => set({ estimatedMinutes })} />
      )}

      <div className="mb-3" role="group" aria-labelledby={`${idPrefix}-method-label`}>
        <p id={`${idPrefix}-method-label`} className="mb-1 text-sm font-bold">どうやって</p>
        <div className="flex flex-wrap gap-2">
          {methods.map((method) => {
            const selected = !customMethodOpen && form.method === method;
            return <button key={method} type="button" aria-pressed={selected} className={methodChipClass(selected)}
              onClick={() => {
                setCustomMethodOpen(false);
                set({ method: selected ? "" : method });
              }}>
              {method}
            </button>;
          })}
          <button type="button" aria-pressed={customMethodOpen} className={methodChipClass(customMethodOpen)}
            onClick={() => {
              revealCustomMethod.current = !customMethodOpen;
              setCustomMethodOpen(!customMethodOpen);
              set({ method: "" });
            }}>
            そのほか
          </button>
        </div>
        {customMethodOpen && (
          <div ref={customMethodField} className="mt-2 scroll-my-2">
            <label htmlFor={`${idPrefix}-custom-method`} className="mb-1 block text-sm font-bold">
              方法を入力 <span className="text-[var(--dim)]">任意</span>
            </label>
            <input id={`${idPrefix}-custom-method`} type="text" {...FIELDS.addRecord.method}
              className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5"
              value={form.method} onChange={(event) => set({ method: event.currentTarget.value })} />
          </div>
        )}
      </div>

      <button
        type="button"
        aria-expanded={detailsOpen}
        className="mb-3 flex w-full items-center justify-between rounded-2xl bg-[var(--surface-soft)] px-4 py-3 text-sm font-bold"
        onClick={() => setDetailsOpen((o) => !o)}
      >
        <span>詳細（{showOtomo && "おとも・"}量・気持ちよさ・体重・ひとこと）<span className="ml-1 text-[var(--dim)]">任意</span></span>
        <span aria-hidden="true">{detailsOpen ? "▴" : "▾"}</span>
      </button>
      {detailsOpen && (
        <div className="mb-2">
          {showOtomo && (
            <>
              <label className="mb-1 block text-sm font-bold" htmlFor={`${idPrefix}-inspiration`}>おとも</label>
              <select
                id={`${idPrefix}-inspiration`}
                className="mb-4 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5"
                value={currentValue}
                disabled={loading || failed}
                onChange={({ currentTarget }) => {
                  const item = visible.find(({ id }) => id === currentTarget.value);
                  set({ ...emptyOtomo, otomoId: item?.id ?? null, otomoLabel: item?.name ?? null });
                }}
              >
                <option value="">{loading ? "読み込み中…" : failed ? "おともを読み込めませんでした" : "選択なし"}</option>
                {currentValue === "saved" && <option value="saved" disabled>{currentLabel}（保存時）</option>}
                {visible.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </>
          )}
          <div className="mb-4 space-y-2 rounded-2xl bg-[var(--surface-soft)] p-3">
            <RankPicker label="量" kind="drop" value={form.amount} onChange={(v) => set({ amount: v })} />
            <RankPicker label="気持ちよさ" kind="heart" value={form.pleasure} onChange={(v) => set({ pleasure: v })} />
          </div>
          <div className="mb-2 grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-bold" htmlFor={`${idPrefix}-weight`}>体重（kg）</label>
              <input
                id={`${idPrefix}-weight`}
                aria-label="体重（kg）"
                type="number"
                inputMode="decimal"
                {...FIELDS.addRecord.weightKg}
                step="0.1"
                placeholder="任意"
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5"
                value={form.weight}
                onChange={(e) => set({ weight: e.target.value, weightEdited: true })}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold" htmlFor={`${idPrefix}-memo`}>ひとこと</label>
              <input
                id={`${idPrefix}-memo`}
                aria-label="ひとこと"
                type="text"
                {...FIELDS.addRecord.memo}
                placeholder="任意"
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2.5"
                value={form.memo}
                onChange={(e) => set({ memo: e.target.value })}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
