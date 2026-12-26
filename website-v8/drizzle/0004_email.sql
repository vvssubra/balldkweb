-- Preserve the first six resources and all existing records. The original
-- resource CHECK cannot be widened in-place. COALESCE(new_tool, resource)
-- gives the selected tool for all old and new personal requests.
ALTER TABLE enquiries ADD COLUMN new_tool TEXT CHECK (new_tool IN ('cash-flow','income-growth'));
--> statement-breakpoint
ALTER TABLE enquiries ADD COLUMN owner_alert TEXT NOT NULL DEFAULT 'stored' CHECK (owner_alert IN ('stored','uncertain','failed','accepted'));
--> statement-breakpoint
CREATE INDEX enquiries_recent ON enquiries (requested_at);
--> statement-breakpoint
CREATE INDEX enquiries_email_recent ON enquiries (email, requested_at);
--> statement-breakpoint
CREATE TABLE email_guides (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
    email TEXT COLLATE NOCASE NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
    path TEXT NOT NULL CHECK (path IN ('financial','career')),
    resource TEXT NOT NULL CHECK (resource IN ('rise','insurance-gap','investment','education','retirement','estate','cash-flow','income-growth')),
    source TEXT NOT NULL CHECK (source IN ('facebook','instagram','tiktok','youtube','direct','other')),
    requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    contacted_at TEXT,
    consent_scope TEXT NOT NULL CHECK (consent_scope = 'one_email_guide_v1'),
    status TEXT NOT NULL CHECK (status IN ('stored','uncertain','failed','accepted')),
    CHECK (resource = 'rise' OR path = 'financial')
);
--> statement-breakpoint
CREATE UNIQUE INDEX email_guides_pending ON email_guides (email, path, resource) WHERE contacted_at IS NULL;
--> statement-breakpoint
CREATE INDEX email_guides_email_recent ON email_guides (email, requested_at);
--> statement-breakpoint
CREATE INDEX email_guides_recent ON email_guides (requested_at);
