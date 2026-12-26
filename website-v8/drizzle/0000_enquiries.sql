CREATE TABLE enquiries (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
    email TEXT COLLATE NOCASE NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
    path TEXT NOT NULL CHECK (path IN ('financial', 'career')),
    source TEXT NOT NULL CHECK (source IN ('facebook', 'instagram', 'tiktok', 'youtube', 'direct', 'other')),
    consent_scope TEXT NOT NULL CHECK (consent_scope = 'one_email_follow_up_v1'),
    requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    contacted_at TEXT
);
--> statement-breakpoint
CREATE UNIQUE INDEX enquiries_pending ON enquiries (email, path) WHERE contacted_at IS NULL;
