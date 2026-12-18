import type { ShopDetails } from "../../../../server/src/record-companion";

export {
  COMPANION_KINDS, COMPANION_LABELS, SHOP_CATEGORIES, SHOP_CATEGORY_LABELS,
} from "../../../../server/src/record-companion";
export type { CompanionKind, ShopCategory, ShopDetails } from "../../../../server/src/record-companion";

export const hasShopDetails = (details: ShopDetails | null | undefined) => details != null &&
  Object.values(details).some((value) => typeof value === "string" ? value.trim() !== "" : value != null);
