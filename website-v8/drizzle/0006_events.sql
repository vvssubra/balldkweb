CREATE TABLE studio_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  revision INTEGER NOT NULL DEFAULT 1,
  draft TEXT NOT NULL,
  live TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE event_signups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES studio_events(id),
  name TEXT NOT NULL,
  email TEXT COLLATE NOCASE NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('confirmed','waitlist','checked','cancelled')),
  source TEXT NOT NULL,
  requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  consent_scope TEXT NOT NULL CHECK(consent_scope='event_booking_v1'),
  UNIQUE(event_id,email)
);
--> statement-breakpoint
CREATE INDEX event_signups_by_status ON event_signups(event_id,status,requested_at);
--> statement-breakpoint
CREATE INDEX event_signups_by_time ON event_signups(requested_at);
