import { z } from "@hatch/space-sdk";

export const dataset = z.enum(["prod", "test"]);
export const rank = z.number().int().min(1).max(5);
export const id = z.string().uuid();
export const otomoId = z.string().max(48).regex(/^(?:preset-[a-z]+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/);

export type Dataset = z.infer<typeof dataset>;
