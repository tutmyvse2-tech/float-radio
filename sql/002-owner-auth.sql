-- Additional migration. Does not change or delete station requests.
CREATE TABLE IF NOT EXISTS owner_sessions (key TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS owner_sessions_expiry ON owner_sessions(expires);
CREATE TABLE IF NOT EXISTS owner_auth_rates (key TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS owner_auth_rates_expiry ON owner_auth_rates(expires);
