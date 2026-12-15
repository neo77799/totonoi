ALTER TABLE `support_holds` ADD COLUMN `outcome_enabled` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `support_holds` ADD COLUMN `failure_notice_record_id` integer;
--> statement-breakpoint
ALTER TABLE `support_holds` ADD COLUMN `failure_notice_seen` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `support_holds` ADD COLUMN `achievement_notice_seen` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
UPDATE `support_holds`
SET `outcome_enabled` = 1
WHERE `ended_at` IS NULL
  AND `deadline` > CAST(strftime('%s', 'now') AS integer) * 1000 + CAST(substr(strftime('%f', 'now'), 4, 3) AS integer);
