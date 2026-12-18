import { z } from "@hatch/space-sdk";
import { COMPANION_KINDS } from "../record-companion";
import { companionKindField, shopDetailsField, shopDetailsSchema } from "../record-companion-validation";
import { INSPIRATIONS } from "../record-inspiration";
import type * as schema from "../schema";
import { dataset, otomoId, rank } from "../action-fields";

const inspirationEnum = z.enum(INSPIRATIONS);

export const recordFields = {
  dataset,
  occurredAt: z.string().min(1),
  method: z.string().trim().max(40).nullable().optional(),
  inspiration: inspirationEnum.nullable().optional(),
  otomoId: otomoId.nullable().optional(),
  partner: z.enum(["self", "partner"]).nullable().optional(),
  companionKind: companionKindField,
  shopDetails: shopDetailsField,
  estimatedMinutes: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable().optional(),
  amount: rank.nullable().optional(),
  pleasure: rank.nullable().optional(),
  memo: z.string().trim().max(200).nullable().optional(),
  weightKg: z.number().min(20).max(300).nullable().optional(),
  weightDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  holdToken: z.string().optional(),
};

export const recordOut = z.object({
  id: z.number(),
  occurredAt: z.string(),
  method: z.string().nullable(),
  inspiration: inspirationEnum.nullable(),
  otomoId: otomoId.nullable().optional(),
  otomoLabel: z.string().max(40).nullable().optional(),
  partner: z.enum(["self", "partner"]).nullable(),
  companionKind: z.enum(COMPANION_KINDS).nullable(),
  shopDetails: shopDetailsSchema.nullable(),
  estimatedMinutes: z.number().nullable(),
  amount: z.number().nullable(),
  pleasure: z.number().nullable(),
  memo: z.string().nullable(),
  measurement: z.object({
    totalMs: z.number(),
    cooldownMs: z.number(),
  }).optional(),
});

type RecordRow = typeof schema.records.$inferSelect;
export const recordToOut = (r: RecordRow): z.infer<typeof recordOut> => ({
  id: r.id,
  occurredAt: r.occurredAt.toISOString(),
  method: r.method,
  inspiration: r.inspiration,
  otomoId: r.otomoId,
  otomoLabel: r.otomoLabel,
  partner: r.partner,
  companionKind: r.companionKind,
  shopDetails: r.shopDetails,
  estimatedMinutes: r.estimatedMinutes,
  amount: r.amount,
  pleasure: r.pleasure,
  memo: r.memo,
});
