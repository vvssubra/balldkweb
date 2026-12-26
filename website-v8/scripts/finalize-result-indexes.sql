-- Run only after 0009_results.sql and deployment of a Worker using target-free
-- ON CONFLICT DO NOTHING on both personal reply forms. Safe to run again.
-- Fail before dropping either legacy index if its replacement is missing.
SELECT 1 FROM enquiries INDEXED BY enquiries_tool_pending
WHERE contacted_at IS NULL AND report_erased_at IS NULL LIMIT 0;
SELECT 1 FROM rise_whatsapp INDEXED BY rise_whatsapp_report_pending
WHERE contacted_at IS NULL AND report_erased_at IS NULL LIMIT 0;
DROP INDEX IF EXISTS enquiries_pending;
DROP INDEX IF EXISTS rise_whatsapp_pending;
