import { z } from "@hatch/space-sdk";
import type * as schema from "../schema";

export const urgeOut = z.object({
  id: z.number(),
  occurredAt: z.string(),
  level: z.number(),
  memo: z.string().nullable(),
});
type UrgeRow = typeof schema.urges.$inferSelect;
export const urgeToOut = (u: UrgeRow): z.infer<typeof urgeOut> => ({
  id: u.id,
  occurredAt: u.occurredAt.toISOString(),
  level: u.level,
  memo: u.memo,
});
