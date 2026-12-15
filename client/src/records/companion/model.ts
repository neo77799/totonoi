import type { ShopDetails } from "../../../../server/src/record-companion";
import type { RecordItem } from "../types";

export {
  COMPANION_KINDS, COMPANION_LABELS, SHOP_CATEGORIES, SHOP_CATEGORY_LABELS,
} from "../../../../server/src/record-companion";
export type { CompanionKind, ShopCategory, ShopDetails } from "../../../../server/src/record-companion";

function nameKey(name: string) {
  return name.normalize("NFKC").trim().toLocaleLowerCase("ja-JP");
}

export function shopHistory(records: readonly RecordItem[], selectedShop?: string | null) {
  const shops = new Map<string, string>();
  const staff = new Map<string, string>();
  const selectedKey = nameKey(selectedShop ?? "");

  for (const record of records) {
    if (record.partner !== "partner" || record.companionKind !== "shop") continue;
    const shop = record.shopDetails?.name?.trim();
    if (!shop) continue;
    const shopKey = nameKey(shop);
    shops.set(shopKey, shop);
    const person = record.shopDetails?.staffName?.trim();
    if (person && selectedKey === shopKey) staff.set(nameKey(person), person);
  }

  return {
    shops: [...shops.values()].sort((a, b) => a.localeCompare(b, "ja")),
    staff: [...staff.values()].sort((a, b) => a.localeCompare(b, "ja")),
  };
}

export const hasShopDetails = (details: ShopDetails | null | undefined) => details != null &&
  Object.values(details).some((value) => typeof value === "string" ? value.trim() !== "" : value != null);
