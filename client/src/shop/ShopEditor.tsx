import { useRef, useState } from "react";
import { SHOP_CATEGORIES, SHOP_CATEGORY_LABELS } from "../../../server/src/record-companion";
import { shopPhoneNumber, shopWebUrl, type ShopEntry, type ShopPreset, type ShopProfile, type ShopStaff } from "../../../server/src/shop/model";
import { SupportConfirm } from "../support/SupportConfirm";
import { shopButton, shopInput, shopPrimary } from "./model";
import { useShopBook } from "./ShopBookProvider";

export type ShopEdit =
  | { kind: "new" | "details"; entry: ShopEntry }
  | { kind: "staff"; entry: ShopEntry; item: ShopStaff }
  | { kind: "preset"; entry: ShopEntry; item: ShopPreset };

type Field = "name" | "area" | "url" | "phone" | "durationMinutes" | "priceYen";
type Validation = { field: Field; message: string };

export function ShopEditor({ edit, onCancel, onSaved }: {
  edit: ShopEdit;
  onCancel: () => void;
  onSaved: (saved: ShopEntry, notice: string) => void;
}) {
  const { entry, kind } = edit;
  const [profile, setProfile] = useState(entry.profile);
  const [staff, setStaff] = useState(edit.kind === "staff" ? edit.item : null);
  const [preset, setPreset] = useState(edit.kind === "preset" ? edit.item : null);
  const [confirm, setConfirm] = useState<"discard" | "remove">();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const [validation, setValidation] = useState<Validation>();
  const form = useRef<HTMLFormElement>(null);
  const inFlight = useRef(false);
  const { save } = useShopBook();
  const dirty = JSON.stringify(profile) !== JSON.stringify(entry.profile) ||
    (edit.kind === "staff" && JSON.stringify(staff) !== JSON.stringify(edit.item)) ||
    (edit.kind === "preset" && JSON.stringify(preset) !== JSON.stringify(edit.item));
  const staffExists = staff && entry.profile.staff.some((item) => item.id === staff.id);
  const presetExists = preset && entry.profile.presets.some((item) => item.id === preset.id);
  const title = kind === "new" ? "おみせを登録" : kind === "details" ? "おみせ情報を編集"
    : kind === "staff" ? (staffExists ? "おもてなし係を編集" : "おもてなし係を追加")
    : presetExists ? "プリセットを編集" : "プリセットを追加";
  const subject = kind === "staff" ? "おもてなし係" : kind === "preset" ? "プリセット" : "おみせ";

  function patch(next: Partial<ShopProfile>) {
    setProfile((prior) => ({ ...prior, ...next }));
  }

  function invalid(field: Field, message: string) {
    setValidation({ field, message });
    setProblem("");
    const input = form.current?.elements.namedItem(field);
    if (input instanceof HTMLElement) input.focus();
  }

  function fieldProps(field: Field) {
    const message = validation?.field === field ? validation.message : undefined;
    return {
      name: field,
      "aria-invalid": message ? true : undefined,
      "aria-describedby": message ? `shop-error-${field}` : undefined,
      onInput: () => {
        if (validation?.field === field) setValidation(undefined);
      },
    };
  }

  function fieldError(field: Field) {
    return validation?.field === field
      ? <span id={`shop-error-${field}`} role="alert" className="block text-sm">{validation.message}</span>
      : null;
  }

  function invalidNumber(field: "durationMinutes" | "priceYen", value: number | null, minimum: number) {
    const input = form.current?.elements.namedItem(field);
    return (input instanceof HTMLInputElement && input.validity.badInput) ||
      (value != null && (!Number.isSafeInteger(value) || value < minimum));
  }

  async function persist(next: ShopProfile, notice: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setProblem("");
    try {
      const saved = await save({ ...entry, profile: next });
      onSaved(saved, notice);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "保存できませんでした。もう一度お試しください。");
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  function submit() {
    if (staff) {
      const name = staff.name.trim();
      if (!name) return invalid("name", "おもてなし係の名前を入力してください。");
      const enteredUrl = staff.url?.trim();
      const url = enteredUrl ? shopWebUrl(enteredUrl) : null;
      if (enteredUrl && !url) return invalid("url", "http または https のURLを入力してください。");
      if (url && url.length > 500) return invalid("url", "URLは500文字以内で入力してください。");
      const item = { id: staff.id, name, ...(url ? { url } : {}) };
      const staffList = staffExists ? profile.staff.map((current) => current.id === item.id ? item : current) : [...profile.staff, item];
      void persist({ ...profile, staff: staffList }, "おもてなし係を保存したよ。");
      return;
    }
    if (preset) {
      const name = preset.name.trim();
      if (!name) return invalid("name", "プリセット名を入力してください。");
      if (invalidNumber("durationMinutes", preset.durationMinutes, 1)) {
        return invalid("durationMinutes", "コース時間は1分以上の整数を入力してください。");
      }
      if (invalidNumber("priceYen", preset.priceYen, 0)) {
        return invalid("priceYen", "0円以上の整数を入力してください。");
      }
      const item = { ...preset, name, course: preset.course?.trim() || null };
      const presets = presetExists ? profile.presets.map((current) => current.id === item.id ? item : current) : [...profile.presets, item];
      void persist({ ...profile, presets }, "プリセットを保存したよ。");
      return;
    }

    const name = profile.name.trim();
    if (!name) return invalid("name", "店名を入力してください。");
    const url = profile.url?.trim() || null;
    const phone = profile.phone?.trim() || null;
    if (url && !shopWebUrl(url)) return invalid("url", "http または https のURLを入力してください。");
    if (phone && !shopPhoneNumber(phone)) return invalid("phone", "電話番号の形式を確認してください。");
    void persist({ ...profile, name, area: profile.area?.trim() || null, url, phone }, "おみせを保存したよ。");
  }

  function back() {
    if (dirty) setConfirm("discard");
    else onCancel();
  }

  function remove() {
    if (staffExists && staff) {
      void persist({
        ...profile,
        staff: profile.staff.filter((item) => item.id !== staff.id),
        presets: profile.presets.map((item) => item.staffId === staff.id ? { ...item, staffId: null } : item),
      }, "おもてなし係を外しました。");
    }
    if (presetExists && preset) {
      void persist({ ...profile, presets: profile.presets.filter((item) => item.id !== preset.id) }, "プリセットを外しました。");
    }
  }

  const nameLabel = kind === "staff" ? "おもてなし係の名前" : kind === "preset" ? "プリセット名" : "店名";
  const text = (field: "area" | "url" | "phone", label: string, max: number) => (
    <label className="grid gap-1 text-sm font-bold">
      {label}
      <input {...fieldProps(field)} type={field === "url" ? "url" : field === "phone" ? "tel" : "text"} className={shopInput}
        autoComplete="off" maxLength={max} value={profile[field] ?? ""} onChange={(event) => patch({ [field]: event.currentTarget.value })} />
      {fieldError(field)}
    </label>
  );

  return (
    <div className="mx-auto grid w-full max-w-lg gap-4">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <button type="button" className={shopButton} disabled={saving} onClick={back}>戻る</button>
      </header>
      <form ref={form} className="grid gap-3" noValidate onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <fieldset disabled={saving} className="grid min-w-0 gap-3">
          <label className="grid gap-1 text-sm font-bold">
            {nameLabel}
            <input {...fieldProps("name")} className={shopInput} autoComplete="off" autoFocus maxLength={100}
              value={staff?.name ?? preset?.name ?? profile.name}
              onChange={(event) => {
                const name = event.currentTarget.value;
                if (staff) setStaff({ ...staff, name });
                else if (preset) setPreset({ ...preset, name });
                else patch({ name });
              }} />
            {fieldError("name")}
          </label>
          {staff && <label className="grid gap-1 text-sm font-bold">
            Webページ（任意）
            <input {...fieldProps("url")} type="url" className={shopInput} autoComplete="off" maxLength={500}
              value={staff.url ?? ""} onChange={({ currentTarget }) => setStaff({ ...staff, url: currentTarget.value || undefined })} />
            {fieldError("url")}
          </label>}
          {kind === "details" && (
            <>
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
              <div className="flex flex-wrap gap-x-5 text-sm">
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={profile.favorite}
                  onChange={({ currentTarget }) => patch({ favorite: currentTarget.checked })} />お気に入り</label>
                <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={profile.hidden}
                  onChange={({ currentTarget }) => patch({ hidden: currentTarget.checked })} />おみせの候補に表示しない</label>
              </div>
            </>
          )}
          {preset && (
            <>
              {profile.staff.length > 0 && <label className="grid gap-1 text-sm font-bold">おもてなし係
                <select className={shopInput} value={preset.staffId ?? ""}
                  onChange={({ currentTarget }) => setPreset({ ...preset, staffId: currentTarget.value || null })}>
                  <option value="">未選択</option>
                  {profile.staff.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>}
              <label className="grid gap-1 text-sm font-bold">コース名
                <input className={shopInput} maxLength={100} value={preset.course ?? ""}
                  onChange={({ currentTarget }) => setPreset({ ...preset, course: currentTarget.value || null })} />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid min-w-0 gap-1 text-sm font-bold">コース時間（分）
                  <input {...fieldProps("durationMinutes")} className={shopInput} type="number" inputMode="numeric" min={1} step={1}
                    value={preset.durationMinutes ?? ""} onChange={({ currentTarget }) =>
                      setPreset({ ...preset, durationMinutes: currentTarget.value === "" ? null : currentTarget.valueAsNumber })} />
                  {fieldError("durationMinutes")}
                </label>
                <label className="grid min-w-0 gap-1 text-sm font-bold">目安の金額（円）
                  <input {...fieldProps("priceYen")} className={shopInput} type="number" inputMode="numeric" min={0} step={1}
                    value={preset.priceYen ?? ""} onChange={({ currentTarget }) =>
                      setPreset({ ...preset, priceYen: currentTarget.value === "" ? null : currentTarget.valueAsNumber })} />
                  {fieldError("priceYen")}
                </label>
              </div>
            </>
          )}
        </fieldset>
        {problem && !confirm && <p role="alert" className="text-sm">{problem}</p>}
        <button type="submit" className={shopPrimary} disabled={saving}>{saving ? "保存中…" : `${subject}を保存`}</button>
        {(staffExists || presetExists) && <button type="button" className="min-h-11 justify-self-start text-sm underline underline-offset-4"
          disabled={saving} onClick={() => { setProblem(""); setConfirm("remove"); }}>{subject}を外す</button>}
      </form>
      {confirm === "discard" && <SupportConfirm title="入力内容を破棄しますか？" label="破棄する"
        onCancel={() => setConfirm(undefined)} onConfirm={onCancel} />}
      {confirm === "remove" && <SupportConfirm title={`「${edit.kind === "staff" || edit.kind === "preset" ? edit.item.name : ""}」を外しますか？`}
        label={`${subject}を外す`} busy={saving} error={problem} onCancel={() => setConfirm(undefined)} onConfirm={remove}>
        {staffExists ? "プリセットからもこのおもてなし係が外れます。記録に保存した名前は残ります。" : undefined}
      </SupportConfirm>}
    </div>
  );
}
