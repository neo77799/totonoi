CREATE TABLE `support_holds` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `dataset` text NOT NULL,
  `started_at` integer NOT NULL,
  `deadline` integer NOT NULL,
  `ended_at` integer,
  `undo_record_id` integer,
  `undo_until` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `support_one_open_hold` ON `support_holds` (`dataset`) WHERE `ended_at` IS NULL;
--> statement-breakpoint
CREATE INDEX `support_hold_history` ON `support_holds` (`dataset`, `started_at`);
--> statement-breakpoint
ALTER TABLE `records` ADD COLUMN `support_hold_id` integer REFERENCES `support_holds`(`id`);
--> statement-breakpoint
ALTER TABLE `records` ADD COLUMN `request_key` text;
--> statement-breakpoint
CREATE UNIQUE INDEX `records_request_key` ON `records` (`dataset`, `request_key`);
--> statement-breakpoint
CREATE INDEX `records_support_hold` ON `records` (`support_hold_id`);
--> statement-breakpoint
CREATE TABLE `support_plans` (
  `id` text PRIMARY KEY NOT NULL,
  `dataset` text NOT NULL,
  `name` text NOT NULL,
  `setup` text NOT NULL,
  `updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `support_plan_list` ON `support_plans` (`dataset`, `updated_at`);
--> statement-breakpoint
CREATE TABLE `support_sessions` (
  `id` text PRIMARY KEY NOT NULL,
  `dataset` text NOT NULL,
  `setup` text NOT NULL,
  `state` text NOT NULL,
  `started_at` integer NOT NULL,
  `stopped_at` integer,
  `cooldown_since` integer,
  `cooldown_ms` integer DEFAULT 0 NOT NULL,
  `record_id` integer UNIQUE REFERENCES `records`(`id`) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `support_one_pending_session` ON `support_sessions` (`dataset`) WHERE `state` IN ('running', 'stopped');
--> statement-breakpoint
CREATE INDEX `support_session_history` ON `support_sessions` (`dataset`, `started_at`);
