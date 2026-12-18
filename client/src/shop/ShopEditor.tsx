import { useState } from "react";
import { SHOP_CATEGORIES, SHOP_CATEGORY_LABELS } from "../../../server/src/record-companion";
import { shopPhoneNumber, shopWebUrl, type ShopEntry, type ShopPreset, type ShopProfile } from "../../../server/src/shop/model";
import { shopButton, shopInput, shopPrimary } from "./model";
import { useShopBook } from "./ShopBookProvider";

type TextField = "name" | "area" | "url" | "phone";

export function ShopEditor({ entry, onCancel, onSaved }: {
  entry: ShopEntry;
  onCancel: () => void;
  onSaved: (saved: ShopEntry) => void;
}) {
  const [profile, setProfile] = useState(entry.profile);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const { save } = useShopBook();
  const patch = (next: Partial<ShopProfile>) => setProfile((prior) => ({ ...prior, ...next }));
  const patchPreset = (id: string, next: Partial<ShopPreset>) =>
    setProfile((prior) => ({ ...prior, presets: prior.presets.map((item) => item.id === id ? { ...item, ...next } : item) }));

  async function saveEntry() {
    const normalized = {
      ...profile, name: profile.name.trim(), area: profile.area?.trim() || null,
      url: profile.url?.trim() || null, phone: profile.phone?.trim() || null,
    };
    if (!normalized.name || profile.staff.some((item) => !item.name.trim()) || profile.presets.some((item) => !item.name.trim())) {
      setProblem("おみせ・担当者・プリセットの名前を入力してください。");
      return;
    }
    if (normalized.url && !shopWebUrl(normalized.url)) {
      setProblem("Webページは http または https のURLを入力してください。");
      return;
    }
    if (normalized.phone && !shopPhoneNumber(normalized.phone)) {
      setProblem("電話番号の形式を確認してください。");
      return;
    }
    if (profile.presets.some((item) => (item.durationMinutes != null && (!Number.isSafeInteger(item.durationMinutes) || item.durationMinutes < 1)) ||
      (item.priceYen != null && (!Number.isSafeInteger(item.priceYen) || item.priceYen < 0)))) {
      setProblem("コース時間は1分以上、金額は0円以上の整数で入力してください。");
      return;
    }
    setSaving(true);
    setProblem("");
    try {
      onSaved(await save({ ...entry, profile: normalized }));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "おみせを保存できませんでした。");
    } finally {
      setSaving(false);
    }
  }

  const text = (field: TextField, label: string, max: number) => <label key={field} className="grid gap-1 text-sm font-bold">
    {label}
    <input type={field === "url" ? "url" : field === "phone" ? "tel" : "text"} className={shopInput} autoComplete="off"
      maxLength={max} value={profile[field] ?? ""} onChange={(e) => patch({ [field]: e.currentTarget.value })} />
  </label>;

  return <div className="grid gap-4">
    <div className="grid gap-3 sm:grid-cols-2">
      {text("name", "店名", 100)}
      {text("area", "エリア・支店名", 100)}
      <label className="grid gap-1 text-sm font-bold">おみせの種類
        <select className={shopInput} value={profile.category ?? ""} onChange={({ currentTarget }) =>
          patch({ category: SHOP_CATEGORIES.find((value) => value === currentTarget.value) ?? null })}>
          <option value="">未選択</option>
          {SHOP_CATEGORIES.map((value) => <option key={value} value={value}>{SHOP_CATEGORY_LABELS[value]}</option>)}
        </select>
      </label>
      {text("url", "Webページ", 500)}
      {text("phone", "電話番号", 40)}
      <label className="grid gap-1 text-sm font-bold">メモ
        <textarea className={shopInput} maxLength={200} rows={2} value={profile.memo ?? ""}
          onChange={({ currentTarget }) => patch({ memo: currentTarget.value || null })} />
      </label>
    </div>
    <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={profile.favorite}
        onChange={({ currentTarget }) => patch({ favorite: currentTarget.checked })} /> お気に入り</label>
      {entry.revision > 0 && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={profile.hidden}
        onChange={({ currentTarget }) => patch({ hidden: currentTarget.checked })} /> おみせの候補に表示しない</label>}
    </div>
    <section className="grid gap-2 border-t border-[var(--border)] pt-4">
      <h3 className="font-bold">担当者</h3>
      {profile.staff.map((item, index) => <div key={item.id} className="flex gap-2">
        <input className={shopInput} maxLength={100} aria-label={`担当者 ${index + 1}`} value={item.name}
          onChange={({ currentTarget }) => patch({ staff: profile.staff.map((p) => p.id === item.id ? { ...p, name: currentTarget.value } : p) })} />
        <button type="button" className={shopButton + " shrink-0"} aria-label={`担当者 ${index + 1} を外す`}
          onClick={() => patch({
            staff: profile.staff.filter((p) => p.id !== item.id),
            presets: profile.presets.map((p) => p.staffId === item.id ? { ...p, staffId: null } : p),
          })}>外す</button>
      </div>)}
      {profile.staff.length < 100 && <button type="button" className={shopButton + " justify-self-start"}
        onClick={() => patch({ staff: [...profile.staff, { id: crypto.randomUUID(), name: "" }] })}>担当者を追加</button>}
    </section>
    <section className="grid gap-2 border-t border-[var(--border)] pt-4">
      <h3 className="font-bold">プリセット</h3>
      {profile.presets.map((item, index) => <fieldset key={item.id} className="grid gap-2 rounded-xl border border-[var(--border)] p-3 sm:grid-cols-2">
        <legend className="px-1 text-sm font-bold">{item.name || `プリセット ${index + 1}`}</legend>
        <label className="grid gap-1 text-sm font-bold">プリセット名
          <input className={shopInput} maxLength={100} value={item.name} onChange={({ currentTarget }) => patchPreset(item.id, { name: currentTarget.value })} />
        </label>
        <label className="grid gap-1 text-sm font-bold">担当者
          <select className={shopInput} value={item.staffId ?? ""} onChange={({ currentTarget }) => patchPreset(item.id, { staffId: currentTarget.value || null })}>
            <option value="">未選択</option>
            {profile.staff.filter((p) => p.name.trim()).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-bold">コース名
          <input className={shopInput} maxLength={100} value={item.course ?? ""} onChange={({ currentTarget }) => patchPreset(item.id, { course: currentTarget.value || null })} />
        </label>
        <label className="grid gap-1 text-sm font-bold">コース時間（分）
          <input className={shopInput} type="number" inputMode="numeric" min={1} step={1} value={item.durationMinutes ?? ""}
            onChange={({ currentTarget }) => patchPreset(item.id, { durationMinutes: currentTarget.value === "" ? null : currentTarget.valueAsNumber })} />
        </label>
        <label className="grid gap-1 text-sm font-bold">目安の金額（円）
          <input className={shopInput} type="number" inputMode="numeric" min={0} step={1} value={item.priceYen ?? ""}
            onChange={({ currentTarget }) => patchPreset(item.id, { priceYen: currentTarget.value === "" ? null : currentTarget.valueAsNumber })} />
        </label>
        <button type="button" className={shopButton + " justify-self-start self-end"}
          onClick={() => patch({ presets: profile.presets.filter((p) => p.id !== item.id) })}>このプリセットを外す</button>
      </fieldset>)}
      {profile.presets.length < 100 && <button type="button" className={shopButton + " justify-self-start"}
        onClick={() => patch({ presets: [...profile.presets, {
          id: crypto.randomUUID(), name: "", staffId: null, course: null, durationMinutes: null, priceYen: null,
        }] })}>プリセットを追加</button>}
    </section>
    {problem && <p role="alert" className="text-sm font-bold">{problem}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className={shopPrimary} disabled={saving} onClick={() => { void saveEntry(); }}>{saving ? "保存中…" : "おみせを保存"}</button>
      <button type="button" className={shopButton} disabled={saving} onClick={onCancel}>やめる</button>
    </div>
  </div>;
}
