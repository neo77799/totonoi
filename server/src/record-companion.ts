export const COMPANION_KINDS = ["partner", "friend", "shop", "day_friend", "other"] as const;
export const SHOP_CATEGORIES = ["pinsaro", "soap", "delivery", "massage", "mens_esthe", "other"] as const;

export type CompanionKind = (typeof COMPANION_KINDS)[number];
export type ShopCategory = (typeof SHOP_CATEGORIES)[number];

export function allowsOtomo(partner: "self" | "partner" | null | undefined) {
  return partner !== "partner";
}

export const emptyOtomo = { inspiration: null, otomoId: null, otomoLabel: null } as const;

export const COMPANION_LABELS = {
  partner: "パートナー",
  friend: "おともだち",
  shop: "おみせ",
  day_friend: "いちにちフレンド",
  other: "そのほか",
} satisfies Record<CompanionKind, string>;

export const SHOP_CATEGORY_LABELS = {
  pinsaro: "ピンサロ",
  soap: "ソープ",
  delivery: "デリヘル",
  massage: "マッサージ",
  mens_esthe: "メンズエステ（メンエス）",
  other: "その他",
} satisfies Record<ShopCategory, string>;

export type ShopDetails = {
  shopId?: string | null;
  category?: ShopCategory | null;
  name?: string | null;
  area?: string | null;
  staffName?: string | null;
  priceYen?: number | null;
  course?: string | null;
  durationMinutes?: number | null;
  rating?: number | null;
  memo?: string | null;
};
