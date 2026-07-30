// Tenant schema exports
// IMPORTANT: Tidak ada kolom workspace_id di skema tenant (docs/03-DATABASE.md §13)

import * as chatbots from './chatbots.js';
import * as kbDocuments from './kb_documents.js';
import * as kbChunks from './kb_chunks.js';
import * as conversations from './conversations.js';
import * as messages from './messages.js';

export { chatbots, kbDocuments, kbChunks, conversations, messages };