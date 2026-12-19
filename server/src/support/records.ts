import { and, eq } from "drizzle-orm";
import { records, supportSessions } from "../schema";
import { getOtomoLabel } from "../otomo-settings";
import { allowsOtomo, emptyOtomo } from "../record-companion";
import type { SupportDatabase } from "./database";
import { cancelFailureNotice, findRecord, recordEndsHold, recordImpact, verifyImpact } from "./holds";
import { requireShop } from "../shop/database";
import type { Dataset } from "../action-fields";
import { initializeGraphStartDate } from "../graph-settings";

type Record = typeof records.$inferSelect;

export function parseDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("日時の形式が正しくありません");
  return date;
}

type Fields = {
  occurredAt: string;
  method?: Record["method"];
  partner?: Record["partner"];
  companionKind?: Record["companionKind"];
  shopDetails?: Record["shopDetails"];
  estimatedMinutes?: Record["estimatedMinutes"];
  amount?: Record["amount"];
  pleasure?: Record["pleasure"];
  memo?: Record["memo"];
  inspiration?: Record["inspiration"];
  otomoId?: Record["otomoId"];
  sessionOtomoLabel?: Record["otomoLabel"];
};

async function recordOtomo(db: SupportDatabase, args: Fields & { dataset: Dataset }, partner: Record["partner"], before: Record | undefined) {
  if (!allowsOtomo(partner)) {
    // Older records keep the original snapshot when edited with the same partner category.
    if (!before || allowsOtomo(before.partner)) return emptyOtomo;
    const { inspiration, otomoId, otomoLabel } = before;
    return { inspiration, otomoId, otomoLabel };
  }

  const otomoId = args.otomoId === undefined ? before?.otomoId ?? null : args.otomoId;
  const previousLabel = otomoId === before?.otomoId ? before?.otomoLabel : undefined;
  const otomoLabel = otomoId == null ? null : previousLabel
    ?? await getOtomoLabel(db, args.dataset, otomoId, previousLabel === null ? null : args.sessionOtomoLabel);
  return { inspiration: otomoId != null ? null : args.inspiration, otomoId, otomoLabel };
}

export async function writeRecord(
  db: SupportDatabase,
  args: Fields & { dataset: Dataset; id?: number; requestKey?: string; holdToken?: string; home?: boolean },
  now: number,
) {
  if (args.requestKey) {
    const [previous] = await db.select().from(records).where(and(
      eq(records.dataset, args.dataset), eq(records.requestKey, args.requestKey),
    )).limit(1);
    if (previous) return { record: previous, endedHold: previous.supportHoldId != null && !!args.home, created: false };
  }
  const before = args.id == null ? undefined : await findRecord(db, args.dataset, args.id);
  if (args.id != null && !before) throw new Error("その記録は見つかりませんでした");
  const occurredAt = args.home ? new Date(now) : parseDate(args.occurredAt);
  const impact = await recordImpact(db, args.dataset, occurredAt.getTime(), before, now);
  verifyImpact(impact, args.holdToken, args.home);
  // Earlier callers can omit partner fields when editing a detail.
  const partner = args.partner === undefined && before?.partner === "partner" ? before.partner : args.partner ?? null;
  const requestedCompanion = args.companionKind === undefined ? before?.companionKind : args.companionKind;
  const companionKind = partner === "partner" ? requestedCompanion ?? null : null;
  const suppliedDetails = args.shopDetails === undefined ? before?.shopDetails : args.shopDetails;
  if (companionKind === "shop" && suppliedDetails?.shopId) await requireShop(db, args.dataset, suppliedDetails.shopId);
  const shopDetails = companionKind === "shop" && suppliedDetails &&
    Object.values(suppliedDetails).some((value) => value != null && value !== "") ? suppliedDetails : null;
  const values = {
    occurredAt,
    method: args.method || null,
    partner,
    companionKind,
    shopDetails,
    estimatedMinutes: args.estimatedMinutes === undefined ? before?.estimatedMinutes ?? null : args.estimatedMinutes,
    amount: args.amount ?? null,
    pleasure: args.pleasure ?? null,
    memo: args.memo || null,
    ...await recordOtomo(db, args, partner, before),
    supportHoldId: impact.holdId,
  };

  const [record] = before
    ? await db.update(records).set(values).where(and(eq(records.dataset, args.dataset), eq(records.id, before.id))).returning()
    : await db.insert(records).values({ ...values, dataset: args.dataset, requestKey: args.requestKey }).returning();
  if (!record) throw new Error("記録の保存に失敗しました");
  if (before && before.supportHoldId !== record.supportHoldId) await cancelFailureNotice(db, before);
  await recordEndsHold(db, impact, record, now, !!args.home);
  if (!before) await initializeGraphStartDate(db, args.dataset, occurredAt, now);
  return { record, endedHold: !!impact.hold && impact.hold.endedAt == null && impact.hold.deadline > now, created: !before };
}

export async function removeRecord(db: SupportDatabase, record: Record) {
  await cancelFailureNotice(db, record);
  // Keep the measurement if its linked calendar entry is removed.
  await db.update(supportSessions).set({ recordId: null })
    .where(and(eq(supportSessions.dataset, record.dataset), eq(supportSessions.recordId, record.id)));
  await db.delete(records).where(and(eq(records.dataset, record.dataset), eq(records.id, record.id)));
}
