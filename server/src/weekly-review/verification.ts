import { eq, sql } from "drizzle-orm";
import { z } from "@hatch/space-sdk";
import { meta } from "../schema";
import type { SupportDatabase } from "../support/database";

const weeklyReviewGenerationKey = "weekly_review_verification_generation";
const initialVerificationGeneration = "initial";

export const verificationGenerationField = z.union([z.literal(initialVerificationGeneration), z.uuid()]).nullable();
export const verificationGenerationValue = sql<string>`coalesce(
  (select value from ${meta} where key = ${weeklyReviewGenerationKey}), ${initialVerificationGeneration}
)`;

export async function readVerificationGeneration(db: SupportDatabase) {
  const [generation] = await db.select({ value: meta.value }).from(meta)
    .where(eq(meta.key, weeklyReviewGenerationKey)).limit(1);
  return generation?.value ?? initialVerificationGeneration;
}

export async function rotateVerificationGeneration(db: SupportDatabase) {
  const value = crypto.randomUUID();
  await db.insert(meta).values({ key: weeklyReviewGenerationKey, value }).onConflictDoUpdate({
    target: meta.key, set: { value },
  });
}
