import { z } from "@hatch/space-sdk";
import { COMPANION_KINDS, SHOP_CATEGORIES, type ShopDetails } from "./record-companion";

const shortText = z.string().trim().max(100).nullable().optional();

export const companionKindField = z.enum(COMPANION_KINDS).nullable().optional();
export const shopDetailsSchema = z.object({
  shopId: z.string().uuid().nullable().optional(),
  category: z.enum(SHOP_CATEGORIES).nullable().optional(),
  name: shortText,
  area: shortText,
  staffName: shortText,
  priceYen: z.number().int().nonnegative().nullable().optional(),
  course: shortText,
  durationMinutes: z.number().int().positive().nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  memo: z.string().trim().max(200).nullable().optional(),
}) satisfies z.ZodType<ShopDetails>;

export const shopDetailsField = shopDetailsSchema.nullable().optional();
