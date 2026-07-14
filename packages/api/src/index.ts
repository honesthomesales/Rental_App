// Export types
export type { PropertyType, PropertyStatus, TransactionType, PaymentStatus, LateStatus, PaymentFrequency, Property, Lease, Transaction, CreatePropertyData, UpdatePropertyData, CreateTenantData, UpdateTenantData, CreateTransactionData, UpdateTransactionData, DashboardStats, ScrapedPayment, BankAccount, Loan, Tenant, LateTenant } from './types';

// Export query types
export type { LateTenantRow, LatePeriodRow } from './lib/queries/arrears';

// Export specific database types to avoid conflicts
export type { Database } from './database.types';

export { handleSupabaseError, createApiResponse, getSupabaseClient } from './client';

// Export services
export { PropertiesService } from './services/properties';
export { TenantsService } from './services/tenants';
export { LeasesService } from './services/leases';
export { TransactionsService } from './services/transactions';
export { PaymentsService } from './services/payments';
export { OtherService } from './services/other';
// RentPeriodsService moved to attic - no longer exported
export { PaymentAllocationsService } from './services/paymentAllocations';

// Export standalone allocation function for backward compatibility
export const allocatePayment = async (supabase: any, paymentId: string) => {
  const { PaymentAllocationsService } = await import('./services/paymentAllocations');
  return PaymentAllocationsService.allocatePayment(paymentId, '', 0, '');
};

// Legacy lease fix functions moved to attic - no longer exported 