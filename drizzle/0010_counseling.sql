CREATE TABLE `counseling_entries` (
  `id` text NOT NULL,
  `dataset` text NOT NULL,
  `recorded_at` integer NOT NULL,
  `mood` integer,
  `sleep` integer,
  `fatigue` integer,
  `condition` integer,
  `urge` integer,
  PRIMARY KEY (`dataset`, `id`)
);
--> statement-breakpoint
CREATE INDEX `counseling_history` ON `counseling_entries` (`dataset`, `recorded_at`);
