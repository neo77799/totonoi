CREATE TABLE `weekly_review_notices` (
  `dataset` text NOT NULL,
  `week_start` text NOT NULL,
  `request_id` text NOT NULL,
  PRIMARY KEY (`dataset`, `week_start`)
);
