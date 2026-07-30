-- Grant permissions for service accounts after tenant migrations complete
-- Run as sapa_owner or sapa_app

GRANT USAGE ON SCHEMA public TO sapa_agent;
GRANT SELECT ON kb_documents, kb_chunks, kb_collections, chatbots, chatbot_configs TO sapa_agent;
GRANT INSERT, DELETE ON kb_chunks TO sapa_agent;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO sapa_ro;

-- Default privileges so new tables from future migrations are also protected
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO sapa_ro;