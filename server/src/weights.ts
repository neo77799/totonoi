import { defineAction, z } from "@hatch/space-sdk";
import { and, eq } from "drizzle-orm";
import * as schema from "./schema";
import type { SupportDatabase } from "./support/database";
import { dataset, type Dataset } from "./action-fields";
import { requireDataset } from "./deployment";

export async function saveWeight(
  db: SupportDatabase,
  dataset: Dataset,
  date: string | undefined,
  kg: number | null | undefined,
) {
  if (!date || kg == null) return;
  const existing = await db
    .select()
    .from(schema.weights)
    .where(and(eq(schema.weights.dataset, dataset), eq(schema.weights.date, date)));
  if (existing.length > 0) {
    await db
      .update(schema.weights)
      .set({ kg, updatedAt: new Date() })
      .where(and(eq(schema.weights.dataset, dataset), eq(schema.weights.date, date)));
  } else {
    await db.insert(schema.weights).values({ dataset, date, kg });
  }
}

export const weightActions = {
  setWeight: defineAction({
    description: "指定したデータ区分・日の体重を記録します。kg が null の場合はその日の体重記録を削除します。",
    request: z.object({
      dataset,
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      kg: z.number().min(20).max(300).nullable(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const db = ctx.db<typeof schema>();
      if (args.kg == null) {
        await db
          .delete(schema.weights)
          .where(and(eq(schema.weights.dataset, args.dataset), eq(schema.weights.date, args.date)));
      } else {
        await saveWeight(db, args.dataset, args.date, args.kg);
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
};
