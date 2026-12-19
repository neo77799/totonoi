import { defineAction, z } from "@hatch/space-sdk";
import { and, asc, eq } from "drizzle-orm";
import { unionAll } from "drizzle-orm/sqlite-core";
import { requireDataset } from "../deployment";
import { readGraphStartDate } from "../graph-settings";
import * as schema from "../schema";
import type { SupportDatabase } from "../support/database";
import { dataset } from "../action-fields";
import { testPresetField } from "../test-data/contract";
import { readTestPreset } from "../test-data/seed";
import { urgeOut, urgeToOut } from "../urges/contract";
import { recordOut, recordToOut } from "./contract";

async function hasOtherProdData(db: SupportDatabase) {
  const sources = unionAll(
    db.select({ dataset: schema.urges.dataset }).from(schema.urges).where(eq(schema.urges.dataset, "prod")),
    db.select({ dataset: schema.weights.dataset }).from(schema.weights).where(eq(schema.weights.dataset, "prod")),
    db.select({ dataset: schema.counselingEntries.dataset }).from(schema.counselingEntries).where(eq(schema.counselingEntries.dataset, "prod")),
    db.select({ dataset: schema.dailyCheckIns.dataset }).from(schema.dailyCheckIns).where(and(
      eq(schema.dailyCheckIns.dataset, "prod"), eq(schema.dailyCheckIns.status, "saved"),
    )),
    db.select({ dataset: schema.supportHolds.dataset }).from(schema.supportHolds).where(eq(schema.supportHolds.dataset, "prod")),
    db.select({ dataset: schema.supportSessions.dataset }).from(schema.supportSessions).where(eq(schema.supportSessions.dataset, "prod")),
    db.select({ dataset: schema.supportPlans.dataset }).from(schema.supportPlans).where(eq(schema.supportPlans.dataset, "prod")),
    db.select({ dataset: schema.shopBook.dataset }).from(schema.shopBook).where(eq(schema.shopBook.dataset, "prod")),
    db.select({ dataset: schema.otomoSettings.dataset }).from(schema.otomoSettings).where(eq(schema.otomoSettings.dataset, "prod")),
  ).as("prod_data");
  const [row] = await db.select({ dataset: sources.dataset }).from(sources).limit(1);
  return row != null;
}

export const recordListActions = {
  listAll: defineAction({
    description: "指定したデータ区分（prod=本番 / test=検証）のととのい記録・ほてほて記録・体重記録を取得します。",
    request: z.object({ dataset }),
    response: z.object({
      records: z.array(recordOut),
      urges: z.array(urgeOut),
      weights: z.array(z.object({ date: z.string(), kg: z.number() })),
      counts: z.object({ prod: z.number(), test: z.number() }),
      hasProdData: z.boolean(),
      testPreset: testPresetField,
      graphStartDate: z.iso.date().nullable(),
    }),
    async handler(ctx, args) {
      requireDataset(args.dataset);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.records)
        .where(eq(schema.records.dataset, args.dataset))
        .orderBy(asc(schema.records.occurredAt));
      const us = await db
        .select()
        .from(schema.urges)
        .where(eq(schema.urges.dataset, args.dataset))
        .orderBy(asc(schema.urges.occurredAt));
      const ws = await db
        .select()
        .from(schema.weights)
        .where(eq(schema.weights.dataset, args.dataset))
        .orderBy(asc(schema.weights.date));
      const counts = { prod: 0, test: 0 };
      counts[args.dataset] = rows.length;
      const hasProdData = args.dataset === "prod" && (counts.prod > 0 || await hasOtherProdData(db));
      const linked = await db.select({
        recordId: schema.supportSessions.recordId,
        startedAt: schema.supportSessions.startedAt,
        stoppedAt: schema.supportSessions.stoppedAt,
        cooldownMs: schema.supportSessions.cooldownMs,
      }).from(schema.supportSessions).where(and(
        eq(schema.supportSessions.dataset, args.dataset), eq(schema.supportSessions.state, "saved"),
      ));
      const measurements = new Map(linked.flatMap((item) => item.recordId != null && item.stoppedAt != null
        ? [[item.recordId, { totalMs: item.stoppedAt - item.startedAt, cooldownMs: item.cooldownMs }] as const]
        : []));
      return {
        records: rows.map((row) => {
          const measurement = measurements.get(row.id);
          return measurement ? { ...recordToOut(row), measurement } : recordToOut(row);
        }),
        urges: us.map(urgeToOut),
        weights: ws.map((w) => ({ date: w.date, kg: w.kg })),
        counts,
        hasProdData,
        graphStartDate: await readGraphStartDate(db, args.dataset),
        testPreset: args.dataset === "test" ? await readTestPreset(db) : "standard",
      };
    },
  }),
};
