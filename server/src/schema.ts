import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { INSPIRATIONS } from "./record-inspiration";
import type { OtomoItem } from "./otomo";
import type { PlanSetup, SessionSetup } from "./support/types";

export const supportHolds = sqliteTable("support_holds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull(),
  startedAt: integer("started_at").notNull(),
  deadline: integer("deadline").notNull(),
  endedAt: integer("ended_at"),
  undoRecordId: integer("undo_record_id"),
  undoUntil: integer("undo_until"),
}, (t) => [
  uniqueIndex("support_one_open_hold").on(t.dataset).where(sql`${t.endedAt} IS NULL`),
  index("support_hold_history").on(t.dataset, t.startedAt),
]);

export const records = sqliteTable("records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull().default("prod"),
  occurredAt: integer("occurred_at", { mode: "timestamp_ms" }).notNull(),
  method: text("method"),
  inspiration: text("inspiration", { enum: INSPIRATIONS }),
  otomoId: text("otomo_id"),
  otomoLabel: text("otomo_label"),
  partner: text("partner", { enum: ["self", "partner"] }),
  amount: integer("amount"),
  pleasure: integer("pleasure"),
  memo: text("memo"),
  supportHoldId: integer("support_hold_id").references(() => supportHolds.id),
  requestKey: text("request_key"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
}, (t) => [
  uniqueIndex("records_request_key").on(t.dataset, t.requestKey),
  index("records_support_hold").on(t.supportHoldId),
]);

export const weights = sqliteTable(
  "weights",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    dataset: text("dataset", { enum: ["prod", "test"] }).notNull().default("prod"),
    date: text("date").notNull(),
    kg: real("kg").notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [uniqueIndex("weights_dataset_date").on(t.dataset, t.date)],
);

/* ほてほて記録（ととのい記録とは別種） */
export const urges = sqliteTable("urges", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull().default("prod"),
  occurredAt: integer("occurred_at", { mode: "timestamp_ms" }).notNull(),
  level: integer("level").notNull(),
  memo: text("memo"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const otomoSettings = sqliteTable("otomo_settings", {
  dataset: text("dataset", { enum: ["prod", "test"] }).primaryKey(),
  revision: integer("revision").notNull(),
  items: text("items", { mode: "json" }).$type<OtomoItem[]>().notNull(),
});

export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const supportPlans = sqliteTable("support_plans", {
  id: text("id").primaryKey(),
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull(),
  name: text("name").notNull(),
  setup: text("setup", { mode: "json" }).$type<PlanSetup>().notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (t) => [index("support_plan_list").on(t.dataset, t.updatedAt)]);

export const supportSessions = sqliteTable("support_sessions", {
  id: text("id").primaryKey(),
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull(),
  setup: text("setup", { mode: "json" }).$type<SessionSetup>().notNull(),
  state: text("state", { enum: ["running", "stopped", "saved"] }).notNull(),
  startedAt: integer("started_at").notNull(),
  stoppedAt: integer("stopped_at"),
  cooldownSince: integer("cooldown_since"),
  cooldownMs: integer("cooldown_ms").notNull().default(0),
  recordId: integer("record_id").unique().references(() => records.id, { onDelete: "set null" }),
}, (t) => [
  uniqueIndex("support_one_pending_session").on(t.dataset).where(sql`${t.state} IN ('running', 'stopped')`),
  index("support_session_history").on(t.dataset, t.startedAt),
]);
