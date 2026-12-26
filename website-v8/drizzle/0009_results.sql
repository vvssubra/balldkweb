-- Existing enquiries retain their IDs and keep NULL for uncollected reports.
-- Snapshots are stored with the consented request so deleting the request also deletes the report.
ALTER TABLE enquiries ADD COLUMN result_json TEXT
  CHECK(result_json IS NULL OR (length(result_json) <= 30000 AND json_valid(result_json)
    AND json_extract(result_json,'$.consent') IS 'share_report_v1'));
--> statement-breakpoint
ALTER TABLE rise_whatsapp ADD COLUMN result_json TEXT
  CHECK(result_json IS NULL OR (length(result_json) <= 30000 AND json_valid(result_json)
    AND json_extract(result_json,'$.consent') IS 'share_report_v1'));
--> statement-breakpoint
-- Removing a shared report must not merge its request with, or block, another
-- pending request that never included a report in the first place.
ALTER TABLE enquiries ADD COLUMN report_erased_at TEXT CHECK(report_erased_at IS NULL OR result_json IS NULL);
--> statement-breakpoint
ALTER TABLE rise_whatsapp ADD COLUMN report_erased_at TEXT CHECK(report_erased_at IS NULL OR result_json IS NULL);
--> statement-breakpoint
-- One pending reply per contact, path, tool and sharing choice. Another tool must
-- not disappear behind an unrelated request. Never merge answers by contact.
CREATE UNIQUE INDEX enquiries_tool_pending ON enquiries (
  email, path, COALESCE(new_tool,resource), (result_json IS NOT NULL)
) WHERE contacted_at IS NULL AND report_erased_at IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX rise_whatsapp_report_pending ON rise_whatsapp (
  phone, path, (result_json IS NOT NULL)
) WHERE contacted_at IS NULL AND report_erased_at IS NULL;
-- Leave both old indexes until the previous Worker has stopped serving traffic.
-- See scripts/finalize-result-indexes.sql for the post-deployment switch.
