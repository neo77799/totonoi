import { eq } from "drizzle-orm";
import { meta } from "../schema";
import type { SupportDatabase } from "../support/database";

const weeklyReviewGenerationKey = "weekly_review_verification_generation";

export async function readVerificationGeneration(db: SupportDatabase) {
  const [generation] = await db.select({ value: meta.value }).from(meta)
    .where(eq(meta.key, weeklyReviewGenerationKey)).limit(1);
  return generation?.value ?? "initial";
}

export async function rotateVerificationGeneration(db: SupportDatabase) {
  const value = crypto.randomUUID();
  await db.insert(meta).values({ key: weeklyReviewGenerationKey, value }).onConflictDoUpdate({
    target: meta.key, set: { value },
  });
}
