-- Closing a single request for withdrawn permission must release its pending
-- uniqueness slot. contacted_at therefore marks closure for withdrawn records
-- too. Only a non-withdrawn closure counts as replied or processed.
ALTER TABLE enquiries ADD COLUMN withdrawn_at TEXT
  CHECK(withdrawn_at IS NULL OR (contacted_at IS NOT NULL AND result_json IS NULL AND team_note IS NULL AND flagged=0 AND due IS NULL));
--> statement-breakpoint
ALTER TABLE rise_whatsapp ADD COLUMN withdrawn_at TEXT
  CHECK(withdrawn_at IS NULL OR (contacted_at IS NOT NULL AND result_json IS NULL AND team_note IS NULL AND flagged=0 AND due IS NULL));
--> statement-breakpoint
ALTER TABLE email_guides ADD COLUMN withdrawn_at TEXT
  CHECK(withdrawn_at IS NULL OR contacted_at IS NOT NULL);
