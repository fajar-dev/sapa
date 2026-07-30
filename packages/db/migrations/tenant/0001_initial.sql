-- Migration 0001 - Initial tenant schema
-- IMPORTANT: Tidak ada kolom workspace_id di tabel tenant (docs/03-DATABASE.md §13)

-- Chatbots table
CREATE TABLE chatbots (
  id                 uuid PRIMARY KEY,
  name               text NOT NULL,
  public_key         text NOT NULL UNIQUE,
  is_active          boolean NOT NULL DEFAULT true,
  live_config_id     uuid,
  assignment_policy  text NOT NULL DEFAULT 'round_robin',
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

-- Chatbot domains table
CREATE TABLE chatbot_domains (
  id          uuid PRIMARY KEY,
  chatbot_id  uuid NOT NULL REFERENCES chatbots(id) ON DELETE CASCADE,
  domain      text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chatbot_id, domain)
);

-- Chatbot configs table
CREATE TABLE chatbot_configs (
  id            uuid PRIMARY KEY,
  chatbot_id    uuid NOT NULL REFERENCES chatbots(id) ON DELETE CASCADE,
  version       integer NOT NULL,
  status        text NOT NULL DEFAULT 'draft', -- draft | published | archived
  label         text,
  appearance    jsonb NOT NULL,
  behavior      jsonb NOT NULL,
  retrieval     jsonb NOT NULL,
  models        jsonb NOT NULL,
  published_at  timestamptz,
  published_by  uuid, -- users.id dari control plane; TIDAK ada FK lintas database
  created_by    uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chatbot_id, version)
);

CREATE INDEX ON chatbot_configs (chatbot_id, status, version DESC);