DROP TABLE entries;
--> statement-breakpoint
DROP TABLE entry_details;
--> statement-breakpoint
CREATE TABLE records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  occurred_at INTEGER NOT NULL,
  method TEXT,
  partner TEXT,
  amount INTEGER,
  pleasure INTEGER,
  memo TEXT,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE weights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL UNIQUE,
  kg REAL NOT NULL,
  updated_at INTEGER NOT NULL
);
