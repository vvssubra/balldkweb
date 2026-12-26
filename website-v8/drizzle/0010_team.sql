-- Append one row per change. The newest revision for an email is also its
-- current grant. Keeping a disabled row prevents an environment fallback.
CREATE TABLE studio_team_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL COLLATE NOCASE CHECK (length(email) BETWEEN 3 AND 254 AND email=lower(email) COLLATE BINARY),
  revision INTEGER NOT NULL CHECK (revision>0),
  previous TEXT NOT NULL CHECK (previous IN ('none','editor','publisher','inbox','editor+inbox','publisher+inbox','disabled')),
  role TEXT NOT NULL CHECK (role IN ('editor','publisher','inbox','editor+inbox','publisher+inbox','disabled')),
  actor TEXT NOT NULL CHECK (length(actor) BETWEEN 3 AND 254 AND actor<>email),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (email,revision),
  CHECK (role<>previous)
);
