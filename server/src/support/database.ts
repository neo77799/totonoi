import type { Ctx } from "@hatch/space-sdk";
import * as schema from "../schema";

export function database(ctx: Ctx) {
  return ctx.db<typeof schema>();
}

export type SupportDatabase = Pick<ReturnType<typeof database>, "select" | "insert" | "update" | "delete">;
