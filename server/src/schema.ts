import { sql } from "drizzle-orm";
import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { DAILY_INTENTIONS } from "./daily/day";
import { COMPANION_KINDS, type ShopDetails } from "./record-companion";
import { INSPIRATIONS } from "./record-inspiration";
import type { OtomoItem } from "./otomo";
import type { ShopProfile } from "./shop/model";
import type { PlanSetup, SessionSetup } from "./support/types";
import type { StructuredReview } from "./weekly-review/structured";

export const supportHolds = sqliteTable("support_holds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull(),
  startedAt: integer("started_at").notNull(),
  deadline: integer("deadline").notNull(),
  endedAt: integer("ended_at"),
  undoRecordId: integer("undo_record_id"),
  undoUntil: integer("undo_until"),
  outcomeEnabled: integer("outcome_enabled", { mode: "boolean" }).notNull().default(false),
  failureNoticeRecordId: integer("failure_notice_record_id"),
  failureNoticeSeen: integer("failure_notice_seen", { mode: "boolean" }).notNull().default(false),
  achievementNoticeSeen: integer("achievement_notice_seen", { mode: "boolean" }).notNull().default(false),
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
  companionKind: text("companion_kind", { enum: COMPANION_KINDS }),
  shopDetails: text("shop_details", { mode: "json" }).$type<ShopDetails>(),
  estimatedMinutes: integer("estimated_minutes"),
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

export const counselingEntries = sqliteTable("counseling_entries", {
  id: text("id").notNull(),
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull(),
  recordedAt: integer("recorded_at").notNull(),
  mood: integer("mood"),
  sleep: integer("sleep"),
  fatigue: integer("fatigue"),
  condition: integer("condition"),
  urge: integer("urge"),
  topic: text("topic", { enum: ["BODY", "MIND", "URGE", "HOLD", "TODAY"] }),
  selections: text("selections", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
  memo: text("memo"),
}, (t) => [
  primaryKey({ columns: [t.dataset, t.id] }),
  index("counseling_history").on(t.dataset, t.recordedAt),
]);

export const counselingChatDays = sqliteTable("counseling_chat_days", {
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull(),
  day: text("day").notNull(),
}, (t) => [primaryKey({ columns: [t.dataset, t.day] })]);

export const dailyCheckIns = sqliteTable("daily_check_ins", {
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull(),
  day: text("day").notNull(),
  claimToken: text("claim_token").notNull(),
  claimedAt: integer("claimed_at").notNull(),
  status: text("status", { enum: ["claimed", "skipped", "saved"] }).notNull(),
  intention: text("intention", { enum: DAILY_INTENTIONS }),
}, (t) => [primaryKey({ columns: [t.dataset, t.day] })]);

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

export const shopBook = sqliteTable("shop_book", {
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull(),
  id: text("id").notNull(),
  revision: integer("revision").notNull(),
  profile: text("profile", { mode: "json" }).$type<ShopProfile>().notNull(),
}, (t) => [primaryKey({ columns: [t.dataset, t.id] })]);

export const graphSettings = sqliteTable("graph_settings", {
  dataset: text("dataset", { enum: ["prod", "test"] }).primaryKey(),
  startDate: text("start_date"),
});

export const weeklyReviews = sqliteTable("weekly_reviews", {
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull(),
  weekStart: text("week_start").notNull(),
  weekEnd: text("week_end").notNull(),
  body: text("body").notNull(),
  totomaruComment: text("totomaru_comment").notNull(),
  structured: text("structured", { mode: "json" }).$type<StructuredReview>(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
}, (table) => [primaryKey({ columns: [table.dataset, table.weekStart] })]);

export const weeklyReviewNotices = sqliteTable("weekly_review_notices", {
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull(),
  weekStart: text("week_start").notNull(),
  requestId: text("request_id").notNull(),
}, (table) => [primaryKey({ columns: [table.dataset, table.weekStart] })]);
