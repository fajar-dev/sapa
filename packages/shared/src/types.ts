import type {
  SYSTEM_ROLES,
  CONVERSATION_MODES,
  HANDOFF_STATUSES,
  MESSAGE_ROLES,
} from './constants.js';

export type UserRole = (typeof SYSTEM_ROLES)[keyof typeof SYSTEM_ROLES];
export type ConversationMode = (typeof CONVERSATION_MODES)[keyof typeof CONVERSATION_MODES];
export type HandoffStatus = (typeof HANDOFF_STATUSES)[keyof typeof HANDOFF_STATUSES];
export type MessageRole = (typeof MESSAGE_ROLES)[keyof typeof MESSAGE_ROLES];

export interface ErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
    request_id?: string;
  };
}

export interface ApiResponseEnvelope<T> {
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    request_id?: string;
  };
}

export interface Citation {
  chunk_id: string;
  document_id: string;
  document_title: string;
  content_snippet: string;
  score: number;
}
