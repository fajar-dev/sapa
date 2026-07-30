-- Migration 0001 - Initial control plane schema
-- Generated from docs/03-DATABASE.md

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- Enum types for workspaces table
CREATE TYPE workspace_status AS ENUM ('provisioning', 'active', 'suspended', 'pending_deletion', 'failed');
CREATE TYPE member_status AS ENUM ('active', 'suspended');

-- Workspaces table
CREATE TABLE workspaces (
  id              uuid PRIMARY KEY,
  name            text NOT NULL,
  slug            citext NOT NULL UNIQUE,
  status          workspace_status NOT NULL DEFAULT 'provisioning',
  timezone        text NOT NULL DEFAULT 'Asia/Jakarta',
  default_locale  text NOT NULL DEFAULT 'id',
  usd_idr_rate    numeric(12,2) NOT NULL DEFAULT 16000,
  retention_days  integer NOT NULL DEFAULT 365,
  settings        jsonb NOT NULL DEFAULT '{}'::jsonb,
  suspended_at    timestamptz,
  delete_after    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Tenant databases table (mapping workspace to physical database)
CREATE TABLE tenant_databases (
  workspace_id     uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE RESTRICT,
  db_name          text NOT NULL UNIQUE,
  host             text NOT NULL,
  port             integer NOT NULL DEFAULT 5432,
  cluster_label    text NOT NULL DEFAULT 'primary',
  schema_version   text NOT NULL DEFAULT '0000',
  is_ready         boolean NOT NULL DEFAULT false,
  size_bytes       bigint,
  chunk_count      integer NOT NULL DEFAULT 0,
  last_migrated_at timestamptz,
  last_backup_at   timestamptz,
  last_seen_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON tenant_databases (cluster_label, is_ready);
CREATE INDEX ON tenant_databases (schema_version);

-- Provisioning jobs table
CREATE TYPE provision_job_status AS ENUM ('queued', 'running', 'succeeded', 'failed', 'rolled_back');

CREATE TABLE provisioning_jobs (
  id             uuid PRIMARY KEY,
  workspace_id   uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  kind           text NOT NULL,
  status         provision_job_status NOT NULL DEFAULT 'queued',
  step           text,
  steps_done     text[] NOT NULL DEFAULT '{}',
  error_message  text,
  attempts       smallint NOT NULL DEFAULT 0,
  started_at     timestamptz,
  finished_at    timestamptz,
  created_by     uuid,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON provisioning_jobs (workspace_id, created_at DESC);
CREATE INDEX ON provisioning_jobs (status, created_at) WHERE status IN ('queued','running');

-- Users table
CREATE TABLE users (
  id              uuid PRIMARY KEY,
  email           citext NOT NULL UNIQUE,
  name            text NOT NULL,
  avatar_url      text,
  password_hash   text,
  totp_secret_enc bytea,
  totp_enabled    boolean NOT NULL DEFAULT false,
  last_login_at   timestamptz,
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Roles table
CREATE TABLE roles (
  id            uuid PRIMARY KEY,
  workspace_id  uuid REFERENCES workspaces(id) ON DELETE CASCADE,
  key           text NOT NULL,
  name          text NOT NULL,
  description   text,
  is_system     boolean NOT NULL DEFAULT false,
  permissions   text[] NOT NULL DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, key)
);

-- Workspace members table
CREATE TABLE workspace_members (
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id       uuid NOT NULL REFERENCES roles(id),
  status        member_status NOT NULL DEFAULT 'active',
  joined_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE INDEX ON workspace_members (user_id);

-- Invitations table
CREATE TABLE invitations (
  id            uuid PRIMARY KEY,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  email         citext NOT NULL,
  role_id       uuid NOT NULL,
  token_hash    text NOT NULL,
  invited_by    uuid REFERENCES users(id),
  expires_at    timestamptz NOT NULL,
  accepted_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, email)
);

-- Sessions table
CREATE TABLE sessions (
  id            uuid PRIMARY KEY,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id  uuid REFERENCES workspaces(id) ON DELETE CASCADE,
  token_hash    text NOT NULL UNIQUE,
  ip            inet,
  user_agent    text,
  expires_at    timestamptz NOT NULL,
  revoked_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON sessions (user_id) WHERE revoked_at IS NULL;

-- API keys table
CREATE TABLE api_keys (
  id            uuid PRIMARY KEY,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name          text NOT NULL,
  prefix        text NOT NULL,
  key_hash      text NOT NULL UNIQUE,
  scopes        text[] NOT NULL DEFAULT '{}',
  rpm_limit     integer NOT NULL DEFAULT 600,
  last_used_at  timestamptz,
  expires_at    timestamptz,
  revoked_at    timestamptz,
  created_by    uuid REFERENCES users(id),
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Chatbot directory (denormalized for widget routing)
CREATE TABLE chatbot_directory (
  public_key    text PRIMARY KEY,
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  chatbot_id    uuid NOT NULL,
  is_active     boolean NOT NULL DEFAULT true,
  domains       text[] NOT NULL DEFAULT '{}',
  synced_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON chatbot_directory (workspace_id);

-- Model pricing table
CREATE TABLE model_pricing (
  id                     uuid PRIMARY KEY,
  model                  text NOT NULL,
  effective_from         date NOT NULL,
  input_per_mtok         numeric(10,4) NOT NULL,
  output_per_mtok        numeric(10,4) NOT NULL,
  cached_input_per_mtok  numeric(10,4),
  long_context_threshold integer,
  long_input_per_mtok    numeric(10,4),
  long_output_per_mtok   numeric(10,4),
  retires_on             date,
  notes                  text,
  UNIQUE (model, effective_from)
);

-- Platform usage daily rollup table
CREATE TABLE platform_usage_daily (
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  date          date NOT NULL,
  model         text NOT NULL,
  call_count    integer NOT NULL DEFAULT 0,
  input_tokens  bigint NOT NULL DEFAULT 0,
  output_tokens bigint NOT NULL DEFAULT 0,
  cost_usd      numeric(14,6) NOT NULL DEFAULT 0,
  conversations integer NOT NULL DEFAULT 0,
  synced_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, date, model)
);

-- Platform audit logs table
CREATE TABLE platform_audit_logs (
  id            uuid PRIMARY KEY,
  workspace_id  uuid REFERENCES workspaces(id) ON DELETE SET NULL,
  actor_type    text NOT NULL,
  actor_id      uuid,
  action        text NOT NULL,
  target_type   text,
  target_id     uuid,
  before        jsonb,
  after         jsonb,
  ip            inet,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON platform_audit_logs (workspace_id, created_at DESC);