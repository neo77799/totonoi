import type { ShopCategory } from "../record-companion";

export type ShopStaff = { id: string; name: string; url?: string };
export type ShopPreset = {
  id: string;
  name: string;
  staffId: string | null;
  course: string | null;
  durationMinutes: number | null;
  priceYen: number | null;
};

export type ShopProfile = {
  name: string;
  category: ShopCategory | null;
  area: string | null;
  url: string | null;
  phone: string | null;
  memo: string | null;
  favorite: boolean;
  hidden: boolean;
  staff: ShopStaff[];
  presets: ShopPreset[];
};

export type ShopEntry = {
  id: string;
  revision: number;
  profile: ShopProfile;
};

export function shopWebUrl(value: string) {
  try {
    const url = new URL(value.trim());
    if ((url.protocol === "https:" || url.protocol === "http:") && url.hostname && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}

export function shopPhoneNumber(value: string) {
  const raw = value.normalize("NFKC").trim();
  if (!/^\+?[\d\s()-]+$/.test(raw)) return null;
  const phone = raw.replace(/[\s()-]/g, "");
  return /^\+?\d{5,15}$/.test(phone) ? phone : null;
}
