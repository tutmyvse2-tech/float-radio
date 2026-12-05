-- Apply once to the D1 database bound as REQUESTS_DB (production and preview separately).
CREATE TABLE IF NOT EXISTS station_requests (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 id TEXT NOT NULL UNIQUE,
 type TEXT NOT NULL CHECK(type IN ('station','genre')),
 name TEXT NOT NULL, country TEXT NOT NULL DEFAULT '', website TEXT NOT NULL DEFAULT '',
 genre TEXT NOT NULL DEFAULT '', stream TEXT NOT NULL DEFAULT '', comment TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','checking','reviewed','rejected')),
 note TEXT NOT NULL DEFAULT '', created TEXT NOT NULL, updated TEXT NOT NULL,
 fingerprint TEXT NOT NULL UNIQUE, version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS station_requests_status ON station_requests(status,seq DESC);
CREATE TABLE IF NOT EXISTS suggestion_rates (key TEXT PRIMARY KEY,hits INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS suggestion_rates_expiry ON suggestion_rates(expires);
