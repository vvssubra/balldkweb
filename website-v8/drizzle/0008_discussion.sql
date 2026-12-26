CREATE TABLE studio_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  nickname TEXT NOT NULL CHECK(length(nickname) BETWEEN 1 AND 50),
  comment TEXT NOT NULL CHECK(length(comment) BETWEEN 1 AND 900),
  consent TEXT NOT NULL CHECK(consent='comment_publication_v1'),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','hidden')),
  reply TEXT NOT NULL DEFAULT '',
  suggestion TEXT NOT NULL DEFAULT '',
  revision INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX comments_public ON studio_comments(slug,status,id);
--> statement-breakpoint
CREATE INDEX comments_queue ON studio_comments(status,id);
--> statement-breakpoint
CREATE INDEX comments_recent ON studio_comments(created_at);
--> statement-breakpoint
ALTER TABLE studio_images ADD COLUMN caption TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE studio_images ADD COLUMN favourite INTEGER NOT NULL DEFAULT 0;
