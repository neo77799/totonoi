CREATE TABLE `otomo_settings` (
  `dataset` text PRIMARY KEY NOT NULL,
  `revision` integer NOT NULL,
  `items` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `records` ADD COLUMN `otomo_id` text;
--> statement-breakpoint
ALTER TABLE `records` ADD COLUMN `otomo_label` text;
