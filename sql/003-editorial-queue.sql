-- Additive migration; existing catalogue, requests and owner sessions are untouched.
-- Run once on REQUESTS_DB before opening /admin/editorial/.
CREATE TABLE IF NOT EXISTS editorial_jobs (
 id TEXT PRIMARY KEY,
 fingerprint TEXT NOT NULL UNIQUE,
 kind TEXT NOT NULL CHECK(kind IN ('station','genre','meta','help','collection')),
 input TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','running','draft','need_facts','error','approved')),
 result TEXT,
 error TEXT,
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS editorial_attempts (
 job_id TEXT PRIMARY KEY REFERENCES editorial_jobs(id),
 started INTEGER NOT NULL,
 finished INTEGER,
 model TEXT NOT NULL CHECK(model='gemini-4-hydrogen'),
 outcome TEXT NOT NULL DEFAULT 'running',
 usage TEXT
);
CREATE INDEX IF NOT EXISTS editorial_attempts_started ON editorial_attempts(started);
-- Reservation + job transition are one atomic SQLite statement, including the trigger.
CREATE TRIGGER IF NOT EXISTS editorial_reservation AFTER INSERT ON editorial_attempts
BEGIN
 UPDATE editorial_jobs SET status='running',updated=NEW.started WHERE id=NEW.job_id;
END;
-- Attempts are a budget ledger, not a disposable cache. No expiry / cleanup task.
