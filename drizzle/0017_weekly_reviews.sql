CREATE TABLE `weekly_reviews` (
  `dataset` text NOT NULL,
  `week_start` text NOT NULL,
  `week_end` text NOT NULL,
  `body` text NOT NULL,
  `totomaru_comment` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  PRIMARY KEY (`dataset`, `week_start`)
);
