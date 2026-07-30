// Export tenant manager
export { TenantConnectionManager, buildTenantDsn } from './tenant-manager.js';

// Re-export schema for convenience
export * as controlSchema from './schema/control/index.js';
export * as tenantSchema from './schema/tenant/index.js';