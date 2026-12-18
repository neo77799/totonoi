ALTER TABLE `counseling_entries` ADD COLUMN `topic` text;
--> statement-breakpoint
ALTER TABLE `counseling_entries` ADD COLUMN `selections` text DEFAULT '{}' NOT NULL;
--> statement-breakpoint
ALTER TABLE `counseling_entries` ADD COLUMN `memo` text;
--> statement-breakpoint
CREATE TABLE `counseling_chat_days` (
  `dataset` text NOT NULL,
  `day` text NOT NULL,
  PRIMARY KEY (`dataset`, `day`)
);
