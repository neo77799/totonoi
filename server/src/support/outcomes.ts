import { and, count, desc, eq, gte, lt, or, sql } from "drizzle-orm";
import { records, supportHolds } from "../schema";
import type { SupportDatabase } from "./database";
import type { Dataset } from "../action-fields";

export type HoldResult = "achieved" | "failed";
type HoldStatus = "active" | HoldResult | "ended";

export async function readSupportHolds(db: SupportDatabase, dataset: Dataset, now: number, holdId?: number,
  outcomePeriod?: { startMs: number; endMs: number }) {
  const rows = await db.select({
    id: supportHolds.id,
    startedAt: supportHolds.startedAt,
    deadline: supportHolds.deadline,
    endedAt: supportHolds.endedAt,
    recordCount: count(records.id),
    firstRecordAt: sql<number | null>`min(${records.occurredAt})`,
    outcomeEnabled: supportHolds.outcomeEnabled,
    achievementNoticeSeen: supportHolds.achievementNoticeSeen,
    failureNoticeSeen: supportHolds.failureNoticeSeen,
    failureNoticeAt: sql<number | null>`max(case when ${records.id} = ${supportHolds.failureNoticeRecordId} then ${records.occurredAt} end)`,
  }).from(supportHolds)
    .leftJoin(records, and(eq(records.supportHoldId, supportHolds.id), eq(records.dataset, dataset)))
    .where(and(
      eq(supportHolds.dataset, dataset),
      holdId == null ? undefined : eq(supportHolds.id, holdId),
      outcomePeriod && lt(supportHolds.startedAt, outcomePeriod.endMs),
      outcomePeriod && or(gte(supportHolds.deadline, outcomePeriod.startMs), gte(supportHolds.endedAt, outcomePeriod.startMs)),
    ))
    .groupBy(supportHolds.id).orderBy(desc(supportHolds.id));

  return rows.map(({ recordCount, outcomeEnabled, achievementNoticeSeen, failureNoticeSeen, failureNoticeAt, ...hold }) => {
    const status: HoldStatus = recordCount > 0 ? "failed"
      : hold.endedAt != null && hold.endedAt < hold.deadline ? "ended"
      : hold.deadline <= now ? "achieved" : "active";
    const outcome = outcomeEnabled
      ? status === "failed" && !failureNoticeSeen && failureNoticeAt != null
        ? { result: "failed" as const, at: failureNoticeAt }
        : (status === "active" || status === "achieved") && !achievementNoticeSeen
          ? { result: "achieved" as const, at: hold.deadline }
          : null
      : null;
    return { ...hold, status, outcome };
  });
}

export async function claimHoldOutcome(
  tx: SupportDatabase, dataset: Dataset, id: number, result: HoldResult, now: number,
) {
  const [hold] = await readSupportHolds(tx, dataset, now, id);
  if (hold?.outcome?.result !== result || hold.outcome.at > now) return false;

  const seen = result === "achieved" ? supportHolds.achievementNoticeSeen : supportHolds.failureNoticeSeen;
  const [claimed] = await tx.update(supportHolds)
    .set(result === "achieved" ? { achievementNoticeSeen: true } : { failureNoticeSeen: true })
    .where(and(eq(supportHolds.dataset, dataset), eq(supportHolds.id, id), eq(seen, false)))
    .returning({ id: supportHolds.id });
  return claimed != null;
}
