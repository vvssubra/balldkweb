CREATE TABLE studio_posts (
  slug TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL,
  draft TEXT NOT NULL,
  live TEXT,
  queued TEXT,
  go_live_ms INTEGER,
  previous TEXT,
  published_ms INTEGER,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX studio_posts_updated ON studio_posts(updated_at);
