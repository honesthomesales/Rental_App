import { getLateTenants, getLatePeriodsForLease, getLateTenantsSummary } from '../../lib/queries/arrears';
import { getSupabaseClient } from '../../client';

// Mock the client
jest.mock('../../client', () => ({
  getSupabaseClient: jest.fn()
}));

const mockSupabaseClient = {
  from: jest.fn(() => ({
    select: jest.fn(() => ({
      order: jest.fn(() => ({
        eq: jest.fn(() => ({
          limit: jest.fn(() => Promise.resolve({ data: [], error: null }))
        }))
      }))
    }))
  }))
};

describe('Arrears Queries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getSupabaseClient as jest.Mock).mockReturnValue(mockSupabaseClient);
  });

  describe('getLateTenants', () => {
    it('should return empty array when no data', async () => {
      const result = await getLateTenants();
      
      expect(result.success).toBe(true);
      expect(result.data).toEqual([]);
      expect(result.error).toBeNull();
    });

    it('should apply filters correctly', async () => {
      const mockData = [
        {
          tenant_id: 'tenant-1',
          first_name: 'John',
          last_name: 'Doe',
          balance_due: 1000
        }
      ];

      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => ({
          order: jest.fn(() => ({
            eq: jest.fn(() => ({
              limit: jest.fn(() => Promise.resolve({ data: mockData, error: null }))
            }))
          }))
        }))
      });

      const result = await getLateTenants({
        tenantId: 'tenant-1',
        propertyId: 'property-1',
        limit: 50
      });

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockData);
    });

    it('should handle errors gracefully', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => ({
          order: jest.fn(() => ({
            eq: jest.fn(() => ({
              limit: jest.fn(() => Promise.resolve({ data: null, error: { message: 'Database error' } }))
            }))
          }))
        }))
      });

      const result = await getLateTenants();

      expect(result.success).toBe(false);
      expect(result.data).toBeNull();
      expect(result.error).toBe('Database error');
    });

    it('should return error when Supabase client is not available', async () => {
      (getSupabaseClient as jest.Mock).mockReturnValue(null);

      const result = await getLateTenants();

      expect(result.success).toBe(false);
      expect(result.data).toBeNull();
      expect(result.error).toBe('Supabase client not available');
    });
  });

  describe('getLatePeriodsForLease', () => {
    it('should return periods for a specific lease', async () => {
      const mockData = [
        {
          month: '2025-02',
          tenant_id: 'tenant-1',
          property_id: 'property-1',
          lease_id: 'lease-1',
          balance_due: 500
        }
      ];

      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            order: jest.fn(() => Promise.resolve({ data: mockData, error: null }))
          }))
        }))
      });

      const result = await getLatePeriodsForLease('lease-1');

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockData);
    });

    it('should handle errors gracefully', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            order: jest.fn(() => Promise.resolve({ data: null, error: { message: 'Database error' } }))
          }))
        }))
      });

      const result = await getLatePeriodsForLease('lease-1');

      expect(result.success).toBe(false);
      expect(result.data).toBeNull();
      expect(result.error).toBe('Database error');
    });
  });

  describe('getLateTenantsSummary', () => {
    it('should calculate summary statistics correctly', async () => {
      const mockData = [
        { tenant_id: 'tenant-1', balance_due: 1000 },
        { tenant_id: 'tenant-2', balance_due: 500 },
        { tenant_id: 'tenant-1', balance_due: 200 } // Same tenant, different period
      ];

      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => Promise.resolve({ data: mockData, error: null }))
      });

      const result = await getLateTenantsSummary();

      expect(result.success).toBe(true);
      expect(result.data).toEqual({
        totalTenants: 2, // Unique tenant IDs
        totalBalance: 1700, // Sum of all balance_due
        totalPeriods: 3, // Total number of records
        averageBalance: 850 // totalBalance / totalTenants
      });
    });

    it('should handle empty data', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => Promise.resolve({ data: [], error: null }))
      });

      const result = await getLateTenantsSummary();

      expect(result.success).toBe(true);
      expect(result.data).toEqual({
        totalTenants: 0,
        totalBalance: 0,
        totalPeriods: 0,
        averageBalance: 0
      });
    });
  });
});
