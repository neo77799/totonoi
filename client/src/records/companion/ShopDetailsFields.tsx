import { useId, useState } from "react";
import { RankPicker } from "../../components/ranks";
import { blankShopProfile, existingStaff, shopButton, shopInput, shopPresetPatch, shopSearchKey } from "../../shop/model";
import { useShopBook } from "../../shop/ShopBookProvider";
import { ShopPicker } from "../../shop/ShopPicker";
import { hasShopDetails, SHOP_CATEGORIES, SHOP_CATEGORY_LABELS, type ShopDetails } from "./model";
import { useShopHistory } from "./ShopHistoryProvider";

export function ShopDetailsFields({ value, onChange, editingRecord = false }: {
  value: ShopDetails | null | undefined;
  onChange: (value: ShopDetails) => void;
  editingRecord?: boolean;
}) {
  const id = useId();
  const records = useShopHistory();
  const { shops, save } = useShopBook();
  const [open, setOpen] = useState(() => hasShopDetails(value));
  const [linking, setLinking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [presetPrice, setPresetPrice] = useState(false);
  const entry = shops.find((shop) => shop.id === value?.shopId);
  const registeredNames = entry?.profile.staff.map((staff) => staff.name) ?? [];
  const staff = [...registeredNames, ...existingStaff(records, value).filter((name) =>
    !registeredNames.some((registered) => shopSearchKey(name) === shopSearchKey(registered)))];
  const set = (patch: Partial<ShopDetails>) => onChange({ ...value, ...patch });

  async function registerPastShop() {
    setSaving(true);
    setFeedback("");
    try {
      const saved = await save({ id: crypto.randomUUID(), revision: 0, profile: blankShopProfile(value) });
      set({ shopId: saved.id });
      setFeedback("おみせ帳に登録しました。紐付けは記録の保存で確定します。");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "おみせ帳に登録できませんでした。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl bg-[var(--surface-soft)] p-3" aria-label="おみせの詳細">
      <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-1 text-left text-sm font-bold"
        aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
        <span>おみせの詳細 <span className="text-[var(--dim)]">任意</span></span>
        <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div id={id} className="mt-2 grid gap-3">
          <ShopPicker value={value} onChange={(details) => { onChange(details); setPresetPrice(false); }} directInput />
          {editingRecord && !value?.shopId && value?.name?.trim() && <div className="grid gap-2">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="min-h-11 rounded-xl bg-[var(--surface)] px-3 text-sm font-bold" disabled={saving}
                onClick={() => { void registerPastShop(); }}>このおみせをおみせ帳に登録</button>
              {shops.some((shop) => !shop.profile.hidden) && <button type="button" className="min-h-11 rounded-xl bg-[var(--surface)] px-3 text-sm font-bold"
                aria-expanded={linking} onClick={() => setLinking(!linking)}>既存のおみせに紐付ける</button>}
            </div>
            {linking && <ShopPicker value={value} linkOnly onChange={(details) => {
              onChange(details);
              setLinking(false);
              setFeedback("紐付けは記録の保存で確定します。");
            }} />}
          </div>}
          {feedback && <p role="status" className="text-sm">{feedback}</p>}
          {entry && entry.profile.presets.length > 0 && <label className="grid gap-1 text-sm font-bold">
            プリセットで入力する
            <select className={shopInput} value="" onChange={({ currentTarget }) => {
              const preset = entry.profile.presets.find((item) => item.id === currentTarget.value);
              if (!preset) return;
              set(shopPresetPatch(entry, preset));
              if (preset.priceYen != null) setPresetPrice(true);
            }}>
              <option value="">プリセットを選ぶ</option>
              {entry.profile.presets.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>}
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-sm font-bold">
              おみせの種類
              <select className={shopInput} value={value?.category ?? ""} onChange={({ currentTarget }) => {
                set({ category: SHOP_CATEGORIES.find((kind) => kind === currentTarget.value) ?? null });
              }}>
                <option value="">未選択</option>
                {SHOP_CATEGORIES.map((kind) => <option key={kind} value={kind}>{SHOP_CATEGORY_LABELS[kind]}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-bold">
              エリア
              <input type="text" className={shopInput} maxLength={100} autoComplete="off" value={value?.area ?? ""}
                onChange={({ currentTarget }) => set({ area: currentTarget.value })} />
            </label>
          </div>
          <label className="grid gap-1 text-sm font-bold">
            おもてなし係の名前・源氏名
            <input type="text" className={shopInput} maxLength={100} autoComplete="off" spellCheck={false} value={value?.staffName ?? ""}
              onChange={({ currentTarget }) => set({ staffName: currentTarget.value })} />
          </label>
          {staff.length > 0 && <div className="flex flex-wrap gap-2" aria-label="このおみせのおもてなし係候補">
            {staff.filter((name) => shopSearchKey(name).includes(shopSearchKey(value?.staffName ?? ""))).slice(0, 8).map((name) => (
              <button type="button" key={name} className={shopButton} aria-pressed={value?.staffName === name}
                onClick={() => set({ staffName: name })}>{name}</button>
            ))}
          </div>}
          <div className="grid grid-cols-2 gap-2">
            <label className="grid min-w-0 gap-1 text-sm font-bold">
              金額（円）
              <input type="number" inputMode="numeric" min={0} step={1} className={shopInput} value={value?.priceYen ?? ""}
                onChange={({ currentTarget }) => {
                  setPresetPrice(false);
                  set({ priceYen: Number.isFinite(currentTarget.valueAsNumber) ? currentTarget.valueAsNumber : null });
                }} />
              {presetPrice && <span className="text-xs font-normal text-[var(--dim)]">プリセットの目安です。今回の金額に変更できます。</span>}
            </label>
            <label className="grid min-w-0 gap-1 text-sm font-bold">
              コース時間（分）
              <input type="number" inputMode="numeric" min={1} step={1} className={shopInput} value={value?.durationMinutes ?? ""}
                onChange={({ currentTarget }) => set({ durationMinutes: Number.isFinite(currentTarget.valueAsNumber) ? currentTarget.valueAsNumber : null })} />
            </label>
          </div>
          <label className="grid gap-1 text-sm font-bold">
            コース
            <input type="text" className={shopInput} maxLength={100} value={value?.course ?? ""}
              onChange={({ currentTarget }) => set({ course: currentTarget.value })} />
          </label>
          <div className="[&>div]:flex-wrap">
            <RankPicker label="今回の満足度" kind="heart" value={value?.rating ?? null} onChange={(rating) => set({ rating })} />
          </div>
          <label className="grid gap-1 text-sm font-bold">
            おみせのメモ
            <textarea className={shopInput} rows={2} maxLength={200} value={value?.memo ?? ""}
              onChange={({ currentTarget }) => set({ memo: currentTarget.value })} />
          </label>
        </div>
      )}
    </section>
  );
}
