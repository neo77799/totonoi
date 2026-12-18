import { jstCalendarDay } from "../daily/day";
import { DEFAULT_OTOMO } from "../otomo";
import { counselingEntries, records, supportSessions, urges, weights } from "../schema";
import type { SupportDatabase } from "../support/database";
import { DAY_MS } from "../support/holds";
import { sampleShopVisits } from "./shops";

const dataset = "test" as const;
const minute = 60_000;
const dayCount = 180;
const batchSize = 30;
const density = ["07:15", "10:00", "14:40", "20:30", "23:15"];
const regular = ["07:15", "20:30"];

export async function seedHeavyUsage(db: SupportDatabase, now: number) {
  const todayStart = Date.parse(`${jstCalendarDay(now)}T00:00:00+09:00`);
  const days = Array.from({ length: dayCount }, (_, index) => jstCalendarDay(todayStart - (index + 1) * DAY_MS));

  // Small batches keep statement parameters well below the SQLite limit.
  for (let start = 0; start < days.length; start += batchSize) {
    const batch = days.slice(start, start + batchSize);
    const measuredAt = new Set<number>();
    const visits = batch.flatMap((date, index) => {
      const day = start + index;
      const times = day % 3 === 0 ? density : regular;
      return times.map((time, slot) => {
        const occurredAt = new Date(`${date}T${time}:00+09:00`);
        const shopDetails = day % 5 === 0 && slot === 1
          ? sampleShopVisits[Math.floor(day / 5) % sampleShopVisits.length] : undefined;
        const otomo = !shopDetails && (day + slot) % 4 !== 0
          ? DEFAULT_OTOMO[(day * 3 + slot) % DEFAULT_OTOMO.length] : undefined;
        if (day % 6 === 0 && slot === 0) measuredAt.add(occurredAt.getTime());
        return {
          dataset, occurredAt,
          partner: shopDetails ? "partner" as const : "self" as const,
          method: shopDetails ? "なかよし" : slot % 2 ? "おもちゃ" : "おてて",
          companionKind: shopDetails ? "shop" as const : null, shopDetails,
          otomoId: otomo?.id, otomoLabel: otomo?.name,
          amount: (day + slot) % 7 < 5 ? (day + slot) % 5 + 1 : null,
          pleasure: (day * 2 + slot) % 6 < 5 ? (day + slot * 2) % 5 + 1 : null,
          estimatedMinutes: shopDetails && day % 2 === 0 ? 30 + day % 45 : null,
          memo: shopDetails ? "おみせ履歴の検証用" : null,
        };
      });
    });
    const measured: (typeof supportSessions.$inferInsert)[] = [];
    for (let offset = 0; offset < visits.length; offset += batchSize) {
      const inserted = await db.insert(records).values(visits.slice(offset, offset + batchSize)).returning({
        id: records.id, occurredAt: records.occurredAt, method: records.method,
        otomoId: records.otomoId, otomoLabel: records.otomoLabel,
      });
      for (const record of inserted) {
        const stoppedAt = record.occurredAt.getTime();
        if (!measuredAt.has(stoppedAt)) continue;
        const elapsed = (5 + measured.length % 7) * minute;
        measured.push({
          id: crypto.randomUUID(), dataset, recordId: record.id, state: "saved", startedAt: stoppedAt - elapsed, stoppedAt,
          cooldownMs: measured.length % 3 * minute, setup: {
            partner: "self", method: record.method, inspiration: null, otomoId: record.otomoId, otomoLabel: record.otomoLabel,
            energy: null, urge: null, planName: null,
          },
        });
      }
    }
    if (measured.length > 0) await db.insert(supportSessions).values(measured);
    await db.insert(weights).values(batch.map((date, index) => ({
      dataset, date, kg: Math.round((67 + (start + index) * 0.013 + Math.sin(index) * 0.4) * 10) / 10,
    })));
    await db.insert(urges).values(batch.flatMap((date, index) => ["09:00", "18:30"].map((time, slot) => ({
      dataset, occurredAt: new Date(`${date}T${time}:00+09:00`), level: (start + index + slot * 2) % 5 + 1,
    }))));
    await db.insert(counselingEntries).values(batch.filter((_, index) => (start + index) % 2 === 0).map((date, index) => ({
      dataset, id: crypto.randomUUID(), recordedAt: Date.parse(`${date}T17:00:00+09:00`),
      mood: index % 5 + 1, sleep: (index + 2) % 5 + 1, fatigue: (index + 1) % 5 + 1,
      condition: index % 3 ? (index + 3) % 5 + 1 : null, urge: (index + 4) % 5 + 1,
    })));
  }
}
