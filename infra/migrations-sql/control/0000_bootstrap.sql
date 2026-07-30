-- Bootstrap script for control plane database (sapa_control)
-- Run once per database, before any Drizzle migrations

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;