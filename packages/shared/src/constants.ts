export const SYSTEM_ROLES = {
  OWNER: 'owner',
  ADMIN: 'admin',
  SUPERVISOR: 'supervisor',
  OPERATOR: 'operator',
  VIEWER: 'viewer',
  BILLING: 'billing',
} as const;

export const CONVERSATION_MODES = {
  BOT: 'bot',
  QUEUED: 'queued',
  HUMAN: 'human',
  CLOSED: 'closed',
} as const;

export const HANDOFF_STATUSES = {
  NONE: 'none',
  PENDING: 'pending',
  ASSIGNED: 'assigned',
  RESOLVED: 'resolved',
} as const;

export const MESSAGE_ROLES = {
  VISITOR: 'visitor',
  ASSISTANT: 'assistant',
  OPERATOR: 'operator',
  SYSTEM: 'system',
} as const;

export const DEFAULT_MODELS = {
  PRIMARY_ANSWER: 'gemini-3.6-flash',
  UTILITY_CLASSIFIER: 'gemini-3.5-flash-lite',
  QUALITY_MODE: 'gemini-3.1-pro',
  EMBEDDING: 'gemini-embedding-001',
} as const;

export const EMBEDDING_DIMENSION = 1536;

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
} as const;
