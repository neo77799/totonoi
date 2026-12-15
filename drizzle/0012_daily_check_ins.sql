CREATE TABLE `daily_check_ins` (
  `dataset` text NOT NULL,
  `day` text NOT NULL,
  `claim_token` text NOT NULL,
  `claimed_at` integer NOT NULL,
  `status` text NOT NULL,
  `intention` text,
  PRIMARY KEY (`dataset`, `day`)
);
