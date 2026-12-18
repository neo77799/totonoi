import { z } from "@hatch/space-sdk";
import { otomoId, rank } from "../action-fields";
import { companionKindField, shopDetailsField } from "../record-companion-validation";
import { INSPIRATIONS } from "../record-inspiration";

export const planSetup = z.object({
  partner: z.enum(["self", "partner"]).nullable(),
  companionKind: companionKindField,
  method: z.string().trim().min(1).max(40).nullable(),
  inspiration: z.enum(INSPIRATIONS).nullable(),
  otomoId: otomoId.nullable().optional(),
  otomoLabel: z.string().max(40).nullable().optional(),
});
export const checkIn = z.object({
  energy: rank.nullable(),
  urge: rank.nullable(),
});
export const sessionSetup = planSetup.extend({
  planName: z.string().trim().min(1).max(60).nullable(),
  shopDetails: shopDetailsField,
  ...checkIn.shape,
});

export type PlanSetup = z.infer<typeof planSetup>;
export type SessionSetup = z.infer<typeof sessionSetup>;
