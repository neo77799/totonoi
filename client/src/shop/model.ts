import type { ShopDetails } from "../../../server/src/record-companion";
import type { ShopEntry, ShopPreset, ShopProfile } from "../../../server/src/shop/model";
import type { RecordItem } from "../records/types";

export const shopInput = "min-h-11 min-w-0 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm";
export const shopButton = "min-h-11 rounded-xl bg-[var(--surface-soft)] px-3 py-2 text-sm font-bold";
export const shopPrimary = "min-h-11 rounded-xl bg-[var(--action)] px-4 py-2 text-sm font-bold text-[var(--action-ink)] disabled:opacity-60";

export function blankShopProfile(details?: ShopDetails | null): ShopProfile {
  return {
    name: details?.name?.trim() ?? "",
    area: details?.area?.trim() || null,
    category: details?.category ?? null,
    phone: null, url: null, memo: null, favorite: false, hidden: false,
    staff: details?.staffName?.trim() ? [{ id: crypto.randomUUID(), name: details.staffName.trim() }] : [],
    presets: [],
  };
}

export function shopSnapshot(entry: ShopEntry): ShopDetails {
  const { name, area, category } = entry.profile;
  return { shopId: entry.id, name, area, category };
}

export function shopPresetPatch(entry: ShopEntry, preset: ShopPreset): Partial<ShopDetails> {
  const staff = entry.profile.staff.find((person) => person.id === preset.staffId);
  return {
    ...(staff ? { staffName: staff.name } : {}),
    ...(preset.course != null ? { course: preset.course } : {}),
    ...(preset.durationMinutes != null ? { durationMinutes: preset.durationMinutes } : {}),
    ...(preset.priceYen != null ? { priceYen: preset.priceYen } : {}),
  };
}

export const shopSearchKey = (text: string) => text.normalize("NFKC").trim().toLocaleLowerCase("ja");

function legacyKey(details: ShopDetails) {
  const name = shopSearchKey(details.name ?? "");
  const area = shopSearchKey(details.area ?? "");
  return JSON.stringify([name, area]);
}

type Candidate = { key: string; details: ShopDetails; favorite: boolean; recent: number };

export function orderShops(shops: readonly ShopEntry[], records: readonly RecordItem[]) {
  const last = new Map<string, number>();
  const past = new Map<string, Candidate>();
  for (const record of records) {
    const details = record.shopDetails;
    if (!details) continue;
    const date = new Date(record.occurredAt).getTime();
    if (details.shopId) {
      last.set(details.shopId, Math.max(last.get(details.shopId) ?? 0, date));
    } else if (details.name?.trim()) {
      const key = legacyKey(details);
      const candidate = past.get(key);
      if (!candidate || date > candidate.recent) {
        past.set(key, {
          key: "past-" + key, recent: date, favorite: false,
          details: { name: details.name, area: details.area, category: details.category },
        });
      }
    }
  }
  const registered = shops.filter((s) => !s.profile.hidden).map((entry): Candidate => ({
    key: entry.id,
    details: shopSnapshot(entry),
    favorite: entry.profile.favorite,
    recent: last.get(entry.id) ?? 0,
  }));
  return [...registered, ...past.values()].sort((a, b) =>
    Number(b.favorite) - Number(a.favorite) || b.recent - a.recent ||
    (a.details.name ?? "").localeCompare(b.details.name ?? "", "ja") ||
    (a.details.area ?? "").localeCompare(b.details.area ?? "", "ja"));
}

export function existingStaff(records: readonly RecordItem[], details?: ShopDetails | null) {
  if (!details?.name?.trim()) return [];
  const names = new Map<string, string>();
  [...records].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).forEach((record) => {
    const shop = record.shopDetails;
    if (!shop?.staffName?.trim()) return;
    const same = details.shopId ? details.shopId === shop.shopId : !shop.shopId && legacyKey(details) === legacyKey(shop);
    const key = shopSearchKey(shop.staffName);
    if (same && !names.has(key)) names.set(key, shop.staffName);
  });
  return [...names.values()];
}

export function shopLabel(details: ShopDetails) {
  return [details.name, details.area].filter(Boolean).join(" ・ ");
}
