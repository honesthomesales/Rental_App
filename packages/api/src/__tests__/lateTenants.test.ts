import { getLateTenants, getLateTenantsByTenant, getLateTenantsSummary } from '../lib/queries/lateTenants';

// Mock Supabase client
jest.mock('../../client', () => ({
  createClient: () => ({
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          gte: jest.fn(() => ({
            order: jest.fn(() => ({
              data: [],
              error: null
            }))
          }))
        })),
        gte: jest.fn(() => ({
          order: jest.fn(() => ({
            data: [],
            error: null
          }))
        })),
        order: jest.fn(() => ({
          data: [],
          error: null
        }))
      }))
    }))
  })
}));

describe('Late Tenants Queries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getLateTenants', () => {
    it('should return empty array when no late tenants', async () => {
      const result = await getLateTenants();
      expect(result).toEqual([]);
    });

    it('should apply property filter when provided', async () => {
      const mockClient = require('../../client').createClient();
      const mockQuery = {
        from: jest.fn(() => ({
          select: jest.fn(() => ({
            eq: jest.fn(() => ({
              order: jest.fn(() => ({
                data: [],
                error: null
              }))
            }))
          }))
        }))
      };
      mockClient.from = mockQuery.from;

      await getLateTenants({ propertyId: 'test-property-id' });
      
      expect(mockQuery.from).toHaveBeenCalledWith('RENT_ar_late_tenants_v');
    });

    it('should apply month filter when provided', async () => {
      const mockClient = require('../../client').createClient();
      const mockQuery = {
        from: jest.fn(() => ({
          select: jest.fn(() => ({
            eq: jest.fn(() => ({
              order: jest.fn(() => ({
                data: [],
                error: null
              }))
            }))
          }))
        }))
      };
      mockClient.from = mockQuery.from;

      await getLateTenants({ month: '2025-01-01' });
      
      expect(mockQuery.from).toHaveBeenCalledWith('RENT_ar_late_tenants_v');
    });
  });

  describe('getLateTenantsByTenant', () => {
    it('should group late tenants by tenant_id', async () => {
      const mockClient = require('../../client').createClient();
      const mockData = [
        {
          tenant_id: 'tenant-1',
          property_id: 'property-1',
          balance_due: '100.00',
          first_name: 'John',
          last_name: 'Doe'
        },
        {
          tenant_id: 'tenant-1',
          property_id: 'property-2',
          balance_due: '200.00',
          first_name: 'John',
          last_name: 'Doe'
        },
        {
          tenant_id: 'tenant-2',
          property_id: 'property-3',
          balance_due: '150.00',
          first_name: 'Jane',
          last_name: 'Smith'
        }
      ];

      const mockQuery = {
        from: jest.fn(() => ({
          select: jest.fn(() => ({
            order: jest.fn(() => ({
              data: mockData,
              error: null
            }))
          }))
        }))
      };
      mockClient.from = mockQuery.from;

      const result = await getLateTenantsByTenant();
      
      expect(result).toHaveProperty('tenant-1');
      expect(result).toHaveProperty('tenant-2');
      expect(result['tenant-1']).toHaveLength(2);
      expect(result['tenant-2']).toHaveLength(1);
    });
  });

  describe('getLateTenantsSummary', () => {
    it('should calculate correct summary statistics', async () => {
      const mockClient = require('../../client').createClient();
      const mockData = [
        {
          tenant_id: 'tenant-1',
          balance_due: '100.00'
        },
        {
          tenant_id: 'tenant-1',
          balance_due: '200.00'
        },
        {
          tenant_id: 'tenant-2',
          balance_due: '150.00'
        }
      ];

      const mockQuery = {
        from: jest.fn(() => ({
          select: jest.fn(() => ({
            order: jest.fn(() => ({
              data: mockData,
              error: null
            }))
          }))
        }))
      };
      mockClient.from = mockQuery.from;

      const result = await getLateTenantsSummary();
      
      expect(result.totalTenants).toBe(2); // Unique tenant IDs
      expect(result.totalBalance).toBe(450); // Sum of all balances
      expect(result.totalPeriods).toBe(3); // Total number of late periods
      expect(result.averageBalance).toBe(225); // 450 / 2
    });

    it('should handle empty data gracefully', async () => {
      const result = await getLateTenantsSummary();
      
      expect(result.totalTenants).toBe(0);
      expect(result.totalBalance).toBe(0);
      expect(result.totalPeriods).toBe(0);
      expect(result.averageBalance).toBe(0);
    });
  });
});
