import { LeasesService } from '../../services/leases';
import { getSupabaseClient } from '../../client';

// Mock the client
jest.mock('../../client', () => ({
  getSupabaseClient: jest.fn()
}));

const mockSupabaseClient = {
  from: jest.fn(() => ({
    select: jest.fn(() => ({
      eq: jest.fn(() => ({
        single: jest.fn(() => Promise.resolve({ data: { id: 'lease-1' }, error: null }))
      }))
    })),
    update: jest.fn(() => ({
      eq: jest.fn(() => ({
        select: jest.fn(() => ({
          single: jest.fn(() => Promise.resolve({ 
            data: { 
              id: 'lease-1', 
              rent: 1000, 
              rent_cadence: 'monthly',
              tenant_id: 'tenant-1',
              property_id: 'property-1'
            }, 
            error: null 
          }))
        }))
      }))
    }))
  })),
  rpc: jest.fn(() => Promise.resolve({ error: null }))
};

describe('LeasesService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getSupabaseClient as jest.Mock).mockReturnValue(mockSupabaseClient);
  });

  describe('updateLease', () => {
    it('should update lease and call regeneration function', async () => {
      const leaseId = 'lease-1';
      const payload = {
        rent: 1200,
        rent_cadence: 'monthly' as const,
        rent_due_day: 15,
        lease_start_date: '2025-01-01',
        lease_end_date: '2025-12-31',
        status: 'active',
        notes: 'Updated lease'
      };

      // Mock tenant and property data
      mockSupabaseClient.from.mockImplementation((table: string) => {
        if (table === 'RENT_tenants') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                single: jest.fn(() => Promise.resolve({ 
                  data: { id: 'tenant-1', first_name: 'John', last_name: 'Doe', email: 'john@example.com' }, 
                  error: null 
                }))
              }))
            }))
          };
        }
        if (table === 'RENT_properties') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                single: jest.fn(() => Promise.resolve({ 
                  data: { id: 'property-1', name: 'Test Property', address: '123 Main St', city: 'Test City', state: 'TS' }, 
                  error: null 
                }))
              }))
            }))
          };
        }
        return mockSupabaseClient.from();
      });

      const result = await LeasesService.updateLease(leaseId, payload);

      expect(result.success).toBe(true);
      expect(result.data).toMatchObject({
        id: 'lease-1',
        rent: 1200,
        rent_cadence: 'monthly',
        regenerated: true
      });

      // Verify that the regeneration function was called
      expect(mockSupabaseClient.rpc).toHaveBeenCalledWith('regenerate_rent_periods_for_lease', {
        p_lease_id: leaseId
      });
    });

    it('should handle lease not found error', async () => {
      const leaseId = 'nonexistent-lease';
      const payload = { rent: 1200 };

      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn(() => Promise.resolve({ data: null, error: { message: 'Not found' } }))
          }))
        }))
      });

      const result = await LeasesService.updateLease(leaseId, payload);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Lease not found');
    });

    it('should handle update error', async () => {
      const leaseId = 'lease-1';
      const payload = { rent: 1200 };

      mockSupabaseClient.from.mockImplementation((table: string) => {
        if (table === 'RENT_leases') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                single: jest.fn(() => Promise.resolve({ data: { id: 'lease-1' }, error: null }))
              }))
            })),
            update: jest.fn(() => ({
              eq: jest.fn(() => ({
                select: jest.fn(() => ({
                  single: jest.fn(() => Promise.resolve({ data: null, error: { message: 'Update failed' } }))
                }))
              }))
            }))
          };
        }
        return mockSupabaseClient.from();
      });

      const result = await LeasesService.updateLease(leaseId, payload);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Update failed');
    });

    it('should handle regeneration error gracefully', async () => {
      const leaseId = 'lease-1';
      const payload = { rent: 1200 };

      mockSupabaseClient.rpc.mockResolvedValue({ error: { message: 'Regeneration failed' } });

      const result = await LeasesService.updateLease(leaseId, payload);

      // Should still succeed even if regeneration fails
      expect(result.success).toBe(true);
      expect(result.data?.regenerated).toBe(true);
    });
  });

  describe('deleteLease', () => {
    it('should soft delete lease and call regeneration function', async () => {
      const leaseId = 'lease-1';

      const result = await LeasesService.deleteLease(leaseId);

      expect(result.success).toBe(true);
      expect(result.data).toEqual({
        deleted: true,
        regenerated: true
      });

      // Verify that the lease was updated to terminated status
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('RENT_leases');
      
      // Verify that the regeneration function was called
      expect(mockSupabaseClient.rpc).toHaveBeenCalledWith('regenerate_rent_periods_for_lease', {
        p_lease_id: leaseId
      });
    });

    it('should handle lease not found error', async () => {
      const leaseId = 'nonexistent-lease';

      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn(() => Promise.resolve({ data: null, error: { message: 'Not found' } }))
          }))
        }))
      });

      const result = await LeasesService.deleteLease(leaseId);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Lease not found');
    });

    it('should handle update error', async () => {
      const leaseId = 'lease-1';

      mockSupabaseClient.from.mockImplementation((table: string) => {
        if (table === 'RENT_leases') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                single: jest.fn(() => Promise.resolve({ data: { id: 'lease-1' }, error: null }))
              }))
            })),
            update: jest.fn(() => ({
              eq: jest.fn(() => Promise.resolve({ error: { message: 'Update failed' } }))
            }))
          };
        }
        return mockSupabaseClient.from();
      });

      const result = await LeasesService.deleteLease(leaseId);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Update failed');
    });

    it('should handle regeneration error gracefully', async () => {
      const leaseId = 'lease-1';

      mockSupabaseClient.rpc.mockResolvedValue({ error: { message: 'Regeneration failed' } });

      const result = await LeasesService.deleteLease(leaseId);

      // Should still succeed even if regeneration fails
      expect(result.success).toBe(true);
      expect(result.data?.regenerated).toBe(true);
    });
  });

  describe('error handling', () => {
    it('should handle Supabase client not available', async () => {
      (getSupabaseClient as jest.Mock).mockReturnValue(null);

      const result = await LeasesService.updateLease('lease-1', { rent: 1200 });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Supabase client not available');
    });

    it('should handle unexpected errors', async () => {
      (getSupabaseClient as jest.Mock).mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      const result = await LeasesService.updateLease('lease-1', { rent: 1200 });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Unexpected error');
    });
  });
});
