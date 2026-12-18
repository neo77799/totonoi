import { and, eq } from "drizzle-orm";
import type { Dataset } from "../action-fields";
import { shopBook } from "../schema";
import type { SupportDatabase } from "../support/database";

export async function requireShop(db: SupportDatabase, mode: Dataset, id: string) {
  const [shop] = await db.select({ id: shopBook.id }).from(shopBook)
    .where(and(eq(shopBook.dataset, mode), eq(shopBook.id, id))).limit(1);
  if (!shop) throw new Error("おみせが見つかりません。選び直してください。");
}
