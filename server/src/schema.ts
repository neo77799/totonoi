import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { INSPIRATIONS } from "./record-inspiration";

export const records = sqliteTable("records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dataset: text("dataset", { enum: ["prod", "test"] }).notNull().default("prod"),
  occurredAt: integer("occurred_at", { mode: "timestamp_ms" }).notNull(),
  method: text("method"),
  inspiration: text("inspiration", { enum: INSPIRATIONS }),
  partner: text("partner", { enum: ["self", "partner"] }),
  amount: integer("amount"),
  pleasure: integer("pleasure"),
  memo: text("memo"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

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

export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
