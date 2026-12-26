CREATE TABLE rise_whatsapp (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
    phone TEXT NOT NULL CHECK (
        length(phone) BETWEEN 9 AND 16
        AND phone GLOB '+[1-9]*' AND substr(phone, 2) NOT GLOB '*[^0-9]*'
    ),
    score INTEGER NOT NULL CHECK (typeof(score) = 'integer' AND score BETWEEN 0 AND 100),
    path TEXT NOT NULL CHECK (path IN ('financial', 'career')),
    source TEXT NOT NULL CHECK (source IN ('facebook', 'instagram', 'tiktok', 'youtube', 'direct', 'other')),
    resource TEXT NOT NULL DEFAULT 'rise' CHECK (resource = 'rise'),
    requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    contacted_at TEXT,
    consent_scope TEXT NOT NULL CHECK (consent_scope = 'one_whatsapp_follow_up_with_score_v1'),
    status TEXT NOT NULL CHECK (status IN ('stored', 'uncertain', 'failed', 'accepted'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX rise_whatsapp_pending ON rise_whatsapp (phone, path) WHERE contacted_at IS NULL;
--> statement-breakpoint
CREATE INDEX rise_whatsapp_recent ON rise_whatsapp (requested_at);
--> statement-breakpoint
CREATE INDEX rise_whatsapp_phone_recent ON rise_whatsapp (phone, requested_at);
