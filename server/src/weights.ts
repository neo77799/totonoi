import { and, eq } from "drizzle-orm";
import * as schema from "./schema";
import type { SupportDatabase } from "./support/database";

type Dataset = typeof schema.weights.$inferSelect.dataset;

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
