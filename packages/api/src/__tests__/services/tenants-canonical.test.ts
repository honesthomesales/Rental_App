import { TenantsService } from '../../services/tenants';
import { getSupabaseClient } from '../../client';

// Mock the client
jest.mock('../../client', () => ({
  getSupabaseClient: jest.fn()
}));

// Mock the arrears queries
jest.mock('../../lib/queries/arrears', () => ({
  getLateTenants: jest.fn(),
  getLatePeriodsForLease: jest.fn()
}));

import { getLateTenants, getLatePeriodsForLease } from '../../lib/queries/arrears';
const mockGetLateTenants = getLateTenants as jest.MockedFunction<typeof getLateTenants>;
const mockGetLatePeriodsForLease = getLatePeriodsForLease as jest.MockedFunction<typeof getLatePeriodsForLease>;

const mockSupabaseClient = {
  from: jest.fn(() => ({
    select: jest.fn(() => ({
      eq: jest.fn(() => ({
        single: jest.fn(() => Promise.resolve({ data: null, error: null }))
      }))
    }))
  }))
};

describe('TenantsService Canonical Usage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getSupabaseClient as jest.Mock).mockReturnValue(mockSupabaseClient);
  });

  describe('getLateTenants', () => {
    it('should only use getLateTenants from arrears queries', async () => {
      const mockData = [{
        tenant_id: 'tenant-1',
        property_id: 'property-1',
        lease_id: 'lease-1',
        first_name: 'John',
        last_name: 'Doe',
        balance_due: 1000
      }];

      mockGetLateTenants.mockResolvedValue({
        success: true,
        data: mockData,
        error: null
      });

      const result = await TenantsService.getLateTenants({ limit: 10 });

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockData);
      
      // Verify that getLateTenants was called with correct parameters
      expect(mockGetLateTenants).toHaveBeenCalledWith({ limit: 10 });
      
      // Verify that no direct table access occurred
      expect(mockSupabaseClient.from).not.toHaveBeenCalledWith('RENT_rent_periods');
      expect(mockSupabaseClient.from).not.toHaveBeenCalledWith('RENT_payments');
    });

    it('should handle errors from getLateTenants', async () => {
      mockGetLateTenants.mockResolvedValue({
        success: false,
        data: null,
        error: 'Database error'
      });

      const result = await TenantsService.getLateTenants();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Database error');
    });
  });

  describe('getLatePeriodsForLease', () => {
    it('should only use getLatePeriodsForLease from arrears queries', async () => {
      const mockData = [{
        month: '2025-01',
        tenant_id: 'tenant-1',
        property_id: 'property-1',
        lease_id: 'lease-1',
        rent_period_id: 'period-1',
        billed_rent: 1000,
        billed_late_fees: 50,
        billed_total: 1050,
        alloc_rent: 0,
        alloc_late: 0,
        balance_due: 1050,
        due_date: '2025-01-01',
        period_status: 'late',
        is_late: true
      }];

      mockGetLatePeriodsForLease.mockResolvedValue({
        success: true,
        data: mockData,
        error: null
      });

      const result = await TenantsService.getLatePeriodsForLease('lease-1');

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockData);
      
      // Verify that getLatePeriodsForLease was called with correct parameters
      expect(mockGetLatePeriodsForLease).toHaveBeenCalledWith('lease-1');
      
      // Verify that no direct table access occurred
      expect(mockSupabaseClient.from).not.toHaveBeenCalledWith('RENT_rent_periods');
      expect(mockSupabaseClient.from).not.toHaveBeenCalledWith('RENT_payments');
    });

    it('should handle errors from getLatePeriodsForLease', async () => {
      mockGetLatePeriodsForLease.mockResolvedValue({
        success: false,
        data: null,
        error: 'Lease not found'
      });

      const result = await TenantsService.getLatePeriodsForLease('lease-1');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Lease not found');
    });
  });

  describe('canonical usage enforcement', () => {
    it('should never directly access RENT_rent_periods table for arrears', async () => {
      // This test ensures that any arrears-related methods don't directly access tables
      await TenantsService.getLateTenants();
      await TenantsService.getLatePeriodsForLease('lease-1');

      // Verify that the only table access was through the mocked functions
      // and not through direct supabase calls
      const fromCalls = mockSupabaseClient.from.mock.calls;
      const tableCalls = fromCalls.map(call => call[0]);
      
      // Should not contain direct table access for arrears
      expect(tableCalls).not.toContain('RENT_rent_periods');
      expect(tableCalls).not.toContain('RENT_payments');
    });

    it('should only use the two canonical functions for arrears', async () => {
      // Test that only the two allowed functions are used
      await TenantsService.getLateTenants();
      await TenantsService.getLatePeriodsForLease('lease-1');

      // Verify only the canonical functions were called
      expect(mockGetLateTenants).toHaveBeenCalled();
      expect(mockGetLatePeriodsForLease).toHaveBeenCalled();
      
      // Verify no other arrears-related functions were called
      // (This would need to be expanded if other functions exist)
    });
  });
});
