CREATE TABLE `shop_book` (
  `dataset` text NOT NULL,
  `id` text NOT NULL,
  `revision` integer NOT NULL,
  `profile` text NOT NULL,
  PRIMARY KEY (`dataset`, `id`)
);
