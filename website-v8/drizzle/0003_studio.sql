CREATE TABLE studio_content (
  id INTEGER PRIMARY KEY CHECK(id=1),
  revision INTEGER NOT NULL DEFAULT 0,
  draft TEXT NOT NULL DEFAULT '{}',
  live TEXT NOT NULL DEFAULT '{}',
  previous TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  released_at TEXT
);
--> statement-breakpoint
CREATE TABLE studio_images (
  src TEXT PRIMARY KEY NOT NULL,
  image BLOB NOT NULL CHECK(length(image) BETWEEN 30 AND 1000000),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
