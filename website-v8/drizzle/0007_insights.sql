-- One row per consented tab, local calendar day and page. No timestamps, IPs or lead IDs.
CREATE TABLE studio_metrics (
  day TEXT NOT NULL,
  visit TEXT NOT NULL,
  path TEXT NOT NULL,
  source TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  starts INTEGER NOT NULL DEFAULT 0,
  finishes INTEGER NOT NULL DEFAULT 0,
  downloads INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  nextsteps INTEGER NOT NULL DEFAULT 0,
  registrations INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(day,visit,path)
);
--> statement-breakpoint
ALTER TABLE enquiries ADD COLUMN flagged INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE enquiries ADD COLUMN due TEXT;
--> statement-breakpoint
ALTER TABLE enquiries ADD COLUMN team_note TEXT;
--> statement-breakpoint
ALTER TABLE enquiries ADD COLUMN crm_revision INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE rise_whatsapp ADD COLUMN flagged INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE rise_whatsapp ADD COLUMN due TEXT;
--> statement-breakpoint
ALTER TABLE rise_whatsapp ADD COLUMN team_note TEXT;
--> statement-breakpoint
ALTER TABLE rise_whatsapp ADD COLUMN crm_revision INTEGER NOT NULL DEFAULT 0;
