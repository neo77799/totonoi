import { z } from "@hatch/space-sdk";
import { companionKindField } from "../record-companion-validation";
import { INSPIRATIONS } from "../record-inspiration";

export const dataset = z.enum(["prod", "test"]);
export const rank = z.number().int().min(1).max(5);
export const id = z.string().uuid();
export const otomoId = z.string().max(48).regex(/^(?:preset-[a-z]+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/);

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
  ...checkIn.shape,
});

export type Dataset = z.infer<typeof dataset>;
export type PlanSetup = z.infer<typeof planSetup>;
export type SessionSetup = z.infer<typeof sessionSetup>;
