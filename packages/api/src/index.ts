// Export types
export * from './types';
export * from './database.types';
export * from './types/ui';

// Browser/shared anon client only — privileged server helpers use a separate package export
export {
  supabase,
  getSupabaseClient,
  handleSupabaseError,
  createApiResponse,
  resetSupabaseClient,
} from './client';
export {
  supabase as supabaseRN,
  handleSupabaseError as handleSupabaseErrorRN,
  createApiResponse as createApiResponseRN,
} from './client-rn';

// Export services
export { PropertiesService } from './services/properties';
export { TenantsService } from './services/tenants';
export { LeasesService } from './services/leases';
export { TransactionsService } from './services/transactions';
export { PaymentsService } from './services/payments';
export { RentPeriodsService } from './services/rentPeriods';
export { OtherService } from './services/other';
export type { OtherEntry } from './services/other';
