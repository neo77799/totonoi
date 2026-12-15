ALTER TABLE records ADD COLUMN dataset TEXT NOT NULL DEFAULT 'prod';
--> statement-breakpoint
CREATE TABLE weights_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dataset TEXT NOT NULL DEFAULT 'prod',
  date TEXT NOT NULL,
  kg REAL NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(dataset, date)
);
--> statement-breakpoint
INSERT INTO weights_new (id, dataset, date, kg, updated_at) SELECT id, 'prod', date, kg, updated_at FROM weights;
--> statement-breakpoint
DROP TABLE weights;
--> statement-breakpoint
ALTER TABLE weights_new RENAME TO weights;
--> statement-breakpoint
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
