import { useId, useMemo, useState } from "react";
import { RankPicker } from "../../components/ranks";
import { hasShopDetails, shopHistory, SHOP_CATEGORIES, SHOP_CATEGORY_LABELS, type ShopDetails } from "./model";
import { useShopHistory } from "./ShopHistoryProvider";

const input = "min-w-0 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm";

export function ShopDetailsFields({ value, onChange }: {
  value: ShopDetails | null | undefined;
  onChange: (value: ShopDetails) => void;
}) {
  const id = useId();
  const records = useShopHistory();
  const [open, setOpen] = useState(() => hasShopDetails(value));
  const names = useMemo(() => open ? shopHistory(records, value?.name) : { shops: [], staff: [] }, [open, records, value?.name]);
  const set = (patch: Partial<ShopDetails>) => onChange({ ...value, ...patch });

  return (
    <section className="rounded-2xl bg-[var(--surface-soft)] p-3" aria-label="おみせの詳細">
      <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-1 text-left text-sm font-bold"
        aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
        <span>おみせの詳細 <span className="text-[var(--dim)]">任意</span></span>
        <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div id={id} className="mt-2 grid gap-3">
          <label className="grid gap-1 text-sm font-bold">
            おみせの種類
            <select className={input} value={value?.category ?? ""} onChange={(event) => {
              set({ category: SHOP_CATEGORIES.find((kind) => kind === event.currentTarget.value) ?? null });
            }}>
              <option value="">未選択</option>
              {SHOP_CATEGORIES.map((kind) => <option key={kind} value={kind}>{SHOP_CATEGORY_LABELS[kind]}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-bold">
            店名
            <input type="text" className={input} maxLength={100} autoComplete="off" spellCheck={false} value={value?.name ?? ""}
              onChange={(event) => set({ name: event.currentTarget.value })} />
          </label>
          {names.shops.length > 0 && (
            <select aria-label="過去の店名を選ぶ" className={input} value="" onChange={(event) => {
              if (event.currentTarget.value) set({ name: event.currentTarget.value });
            }}>
              <option value="">過去の店名を選ぶ</option>
              {names.shops.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          )}
          <label className="grid gap-1 text-sm font-bold">
            エリア
            <input type="text" className={input} maxLength={100} autoComplete="off" value={value?.area ?? ""}
              onChange={(event) => set({ area: event.currentTarget.value })} />
          </label>
          <label className="grid gap-1 text-sm font-bold">
            担当者名・源氏名
            <input type="text" className={input} maxLength={100} autoComplete="off" spellCheck={false} value={value?.staffName ?? ""}
              onChange={(event) => set({ staffName: event.currentTarget.value })} />
          </label>
          {names.staff.length > 0 && (
            <select aria-label="このおみせの過去の担当者名を選ぶ" className={input} value="" onChange={(event) => {
              if (event.currentTarget.value) set({ staffName: event.currentTarget.value });
            }}>
              <option value="">このおみせの過去の担当者名を選ぶ</option>
              {names.staff.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          )}
          <div className="grid grid-cols-2 gap-2">
            <label className="grid min-w-0 gap-1 text-sm font-bold">
              金額（円）
              <input type="number" inputMode="numeric" min={0} step={1} className={input} value={value?.priceYen ?? ""}
                onChange={(event) => set({ priceYen: Number.isFinite(event.currentTarget.valueAsNumber) ? event.currentTarget.valueAsNumber : null })} />
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-bold">
              利用時間（分）
              <input type="number" inputMode="numeric" min={1} step={1} className={input} value={value?.durationMinutes ?? ""}
                onChange={(event) => set({ durationMinutes: Number.isFinite(event.currentTarget.valueAsNumber) ? event.currentTarget.valueAsNumber : null })} />
            </label>
          </div>
          <label className="grid gap-1 text-sm font-bold">
            コース
            <input type="text" className={input} maxLength={100} value={value?.course ?? ""}
              onChange={(event) => set({ course: event.currentTarget.value })} />
          </label>
          <div className="[&>div]:flex-wrap">
            <RankPicker label="今回の満足度" kind="heart" value={value?.rating ?? null} onChange={(rating) => set({ rating })} />
          </div>
          <label className="grid gap-1 text-sm font-bold">
            おみせのメモ
            <textarea className={input} rows={2} maxLength={200} value={value?.memo ?? ""}
              onChange={(event) => set({ memo: event.currentTarget.value })} />
          </label>
        </div>
      )}
    </section>
  );
}
