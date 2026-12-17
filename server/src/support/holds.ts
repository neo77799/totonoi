import { and, desc, eq, gt, isNull, lte, ne, or } from "drizzle-orm";
import { records, supportHolds, supportSessions } from "../schema";
import type { SupportDatabase } from "./database";
import type { Dataset } from "../action-fields";

export const DAY_MS = 86400000;
const UNDO_MS = 12000;

export type Hold = typeof supportHolds.$inferSelect;
type Record = typeof records.$inferSelect;

export async function activeHold(db: SupportDatabase, dataset: Dataset, now: number) {
  const [hold] = await db.select().from(supportHolds).where(and(
    eq(supportHolds.dataset, dataset), isNull(supportHolds.endedAt), gt(supportHolds.deadline, now),
  )).limit(1);
  return hold;
}

export async function startHold(db: SupportDatabase, dataset: Dataset, deadline: number, now: number) {
  if (deadline <= now) throw new Error("終了日時はこれからの日時を選んでください。");
  const [running] = await db.select({ id: supportSessions.id }).from(supportSessions)
    .where(and(eq(supportSessions.dataset, dataset), eq(supportSessions.state, "running"))).limit(1);
  if (running) throw new Error("計測を終えてから、おあずけをはじめてください。");
  await db.update(supportHolds).set({ endedAt: supportHolds.deadline }).where(and(
    eq(supportHolds.dataset, dataset), isNull(supportHolds.endedAt), lte(supportHolds.deadline, now),
  ));
  if (await activeHold(db, dataset, now)) throw new Error("おあずけ期間が進行中です。");
  await db.insert(supportHolds).values({ dataset, startedAt: now, deadline, outcomeEnabled: true });
}

async function findHold(db: SupportDatabase, dataset: Dataset, at: number) {
  const [hold] = await db.select().from(supportHolds).where(and(
    eq(supportHolds.dataset, dataset), lte(supportHolds.startedAt, at), gt(supportHolds.deadline, at),
    or(isNull(supportHolds.endedAt), gt(supportHolds.endedAt, at)),
  )).orderBy(desc(supportHolds.id)).limit(1);
  return hold;
}

export async function findRecord(db: SupportDatabase, dataset: Dataset, id: number) {
  const [record] = await db.select().from(records).where(and(eq(records.dataset, dataset), eq(records.id, id))).limit(1);
  return record;
}

export async function recordImpact(
  db: SupportDatabase, dataset: Dataset, occurredAt: number | null, before: Record | undefined, now: number,
) {
  if (occurredAt != null && occurredAt === before?.occurredAt.getTime()) {
    return { holdId: before.supportHoldId, hold: undefined, token: null, message: null, blocked: false, kind: null };
  }
  const previous = before?.supportHoldId ?? null;
  const [previousHold] = previous == null ? [] : await db.select().from(supportHolds)
    .where(and(eq(supportHolds.id, previous), eq(supportHolds.dataset, dataset))).limit(1);
  // A failed hold's actual end is the original failure time. A correction can
  // keep that link within the planned window unless a different hold covers it.
  const withinOriginal = occurredAt != null && previousHold != null &&
    previousHold.startedAt <= occurredAt && occurredAt < previousHold.deadline;
  const actual = occurredAt == null ? undefined : await findHold(db, dataset, occurredAt);
  const hold = actual ?? (withinOriginal ? previousHold : undefined);
  if (hold && occurredAt != null && occurredAt > now) {
    return { holdId: hold.id, hold, token: null, message: "この日時はおあずけ期間中です。実際にととのってから記録してください。", blocked: true, kind: null };
  }
  const holdId = hold?.id ?? null;
  if (holdId === previous) return { holdId, hold, token: null, message: null, blocked: false, kind: null };

  const [existing] = hold ? await db.select({ id: records.id }).from(records)
    .where(and(eq(records.dataset, dataset), eq(records.supportHoldId, hold.id))).limit(1) : [];
  const token = JSON.stringify([
    dataset, before?.id, before?.occurredAt.getTime(), occurredAt,
    previous, previousHold?.endedAt, holdId, hold?.endedAt, existing?.id,
    hold ? hold.deadline <= now : false,
  ]);
  let message = "記録を変更すると、前のおあずけ期間の結果が見直されます。";
  let kind: "current" | "achieved" | "previous" = "previous";
  if (hold) {
    const achieved = hold.deadline <= now && !existing && (hold.endedAt == null || hold.endedAt === hold.deadline);
    kind = achieved ? "achieved" : "current";
    const consequence = achieved ? "達成済みのおあずけが「失敗」に変わります。"
      : "おあずけ期間に含まれます。登録すると結果は「失敗」になります。";
    message = previousHold ? consequence + " 前のおあずけの結果も見直されます。" : consequence;
  }
  return { holdId, hold, token, message, blocked: false, kind };
}

export type RecordImpact = Awaited<ReturnType<typeof recordImpact>>;

export function verifyImpact(impact: RecordImpact, token?: string, home = false) {
  if (impact.blocked) throw new Error(impact.message ?? "この日時では記録できません。");
  if (!home && impact.token != null && impact.token !== token) {
    throw new Error("おあずけの状況が変わりました。もう一度ご確認ください。");
  }
}

export async function recordEndsHold(db: SupportDatabase, impact: RecordImpact, record: Record, now: number, home: boolean) {
  const hold = impact.hold;
  if (!hold) return;
  const early = hold.deadline > now;
  if (hold.endedAt != null) {
    if (!early && hold.outcomeEnabled && !hold.achievementNoticeSeen) {
      await db.update(supportHolds).set({ achievementNoticeSeen: true }).where(eq(supportHolds.id, hold.id));
    }
    return;
  }
  await db.update(supportHolds).set({
    endedAt: early ? record.occurredAt.getTime() : hold.deadline,
    failureNoticeRecordId: early && hold.outcomeEnabled ? record.id : null,
    achievementNoticeSeen: early ? hold.achievementNoticeSeen : true,
    undoRecordId: early && home ? record.id : null,
    undoUntil: early && home ? now + UNDO_MS : null,
  }).where(eq(supportHolds.id, hold.id));
}

export async function cancelFailureNotice(db: SupportDatabase, record: Record) {
  if (record.supportHoldId == null) return;
  await db.update(supportHolds).set({ failureNoticeRecordId: null }).where(and(
    eq(supportHolds.dataset, record.dataset),
    eq(supportHolds.id, record.supportHoldId),
    eq(supportHolds.failureNoticeRecordId, record.id),
  ));
}

export async function undoHoldRecord(db: SupportDatabase, record: Record, now: number) {
  if (record.supportHoldId == null) return null;
  const [hold] = await db.select().from(supportHolds).where(and(
    eq(supportHolds.id, record.supportHoldId), eq(supportHolds.dataset, record.dataset),
  )).limit(1);
  if (!hold || hold.undoRecordId !== record.id || hold.undoUntil == null || hold.undoUntil <= now) {
    throw new Error("この打刻の取り消しは終了しました。履歴から訂正できます。");
  }
  const [newer] = await db.select({ id: supportHolds.id }).from(supportHolds).where(and(
    eq(supportHolds.dataset, record.dataset), gt(supportHolds.id, hold.id),
  )).limit(1);
  if (newer) throw new Error("次のおあずけが始まったため、打刻を取り消せません。履歴から訂正できます。");

  const [remaining] = await db.select({ id: records.id }).from(records).where(and(
    eq(records.dataset, record.dataset), eq(records.supportHoldId, hold.id), ne(records.id, record.id),
  )).limit(1);
  if (!remaining && hold.deadline > now) {
    const [running] = await db.select({ id: supportSessions.id }).from(supportSessions).where(and(
      eq(supportSessions.dataset, record.dataset), eq(supportSessions.state, "running"),
    )).limit(1);
    if (running) throw new Error("計測中はおあずけに戻せません。履歴から記録を訂正できます。");
  }
  await db.update(supportHolds).set({
    endedAt: remaining ? hold.endedAt : hold.deadline <= now ? hold.deadline : null,
    undoRecordId: null,
    undoUntil: null,
  }).where(eq(supportHolds.id, hold.id));
  return !remaining && hold.deadline > now ? hold.deadline : null;
}
