ALTER TABLE enquiries ADD COLUMN resource TEXT NOT NULL DEFAULT 'rise' CHECK (resource IN ('rise','insurance-gap','investment','education','retirement','estate'));
