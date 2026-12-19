CREATE TABLE `graph_settings` (
  `dataset` text PRIMARY KEY NOT NULL,
  `start_date` text
);
--> statement-breakpoint
INSERT INTO `graph_settings` (`dataset`)
SELECT `dataset` FROM `records`
UNION
SELECT `dataset` FROM `urges`;
