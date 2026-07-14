import { NextRequest } from 'next/server';
import { PUT, DELETE } from '../../app/api/leases/[leaseId]/route';

// Mock the LeasesService
jest.mock('@rental-app/api', () => ({
  LeasesService: {
    updateLease: jest.fn(),
    deleteLease: jest.fn()
  }
}));

import { LeasesService } from '@rental-app/api';
const mockLeasesService = LeasesService as jest.Mocked<typeof LeasesService>;

describe('/api/leases/[leaseId]', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('PUT /api/leases/[leaseId]', () => {
    it('should update lease successfully', async () => {
      const mockLease = {
        id: 'lease-1',
        rent: 1200,
        rent_cadence: 'monthly',
        rent_due_day: 15,
        lease_start_date: '2025-01-01',
        lease_end_date: '2025-12-31',
        status: 'active',
        notes: 'Updated lease',
        regenerated: true
      };

      mockLeasesService.updateLease.mockResolvedValue({
        success: true,
        data: mockLease,
        error: null
      });

      const request = new NextRequest('http://localhost:3000/api/leases/lease-1', {
        method: 'PUT',
        body: JSON.stringify({
          rent: 1200,
          rent_cadence: 'monthly',
          rent_due_day: 15
        })
      });

      const response = await PUT(request, { params: { leaseId: 'lease-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toEqual(mockLease);
      expect(data.regenerated).toBe(true);
      expect(mockLeasesService.updateLease).toHaveBeenCalledWith('lease-1', {
        rent: 1200,
        rent_cadence: 'monthly',
        rent_due_day: 15
      });
    });

    it('should validate rent_cadence', async () => {
      const request = new NextRequest('http://localhost:3000/api/leases/lease-1', {
        method: 'PUT',
        body: JSON.stringify({
          rent_cadence: 'invalid'
        })
      });

      const response = await PUT(request, { params: { leaseId: 'lease-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Invalid rent_cadence. Must be monthly, weekly, or bi-weekly');
    });

    it('should validate rent_due_day', async () => {
      const request = new NextRequest('http://localhost:3000/api/leases/lease-1', {
        method: 'PUT',
        body: JSON.stringify({
          rent_due_day: 32
        })
      });

      const response = await PUT(request, { params: { leaseId: 'lease-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Invalid rent_due_day. Must be between 1 and 31');
    });

    it('should validate due_weekday', async () => {
      const request = new NextRequest('http://localhost:3000/api/leases/lease-1', {
        method: 'PUT',
        body: JSON.stringify({
          due_weekday: 7
        })
      });

      const response = await PUT(request, { params: { leaseId: 'lease-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Invalid due_weekday. Must be between 0 and 6');
    });

    it('should handle invalid lease ID', async () => {
      const request = new NextRequest('http://localhost:3000/api/leases/', {
        method: 'PUT',
        body: JSON.stringify({ rent: 1200 })
      });

      const response = await PUT(request, { params: { leaseId: '' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Invalid lease ID');
    });

    it('should handle service errors', async () => {
      mockLeasesService.updateLease.mockResolvedValue({
        success: false,
        data: null,
        error: 'Lease not found'
      });

      const request = new NextRequest('http://localhost:3000/api/leases/lease-1', {
        method: 'PUT',
        body: JSON.stringify({ rent: 1200 })
      });

      const response = await PUT(request, { params: { leaseId: 'lease-1' } });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Lease not found');
    });

    it('should handle unexpected errors', async () => {
      mockLeasesService.updateLease.mockRejectedValue(new Error('Unexpected error'));

      const request = new NextRequest('http://localhost:3000/api/leases/lease-1', {
        method: 'PUT',
        body: JSON.stringify({ rent: 1200 })
      });

      const response = await PUT(request, { params: { leaseId: 'lease-1' } });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Unexpected error');
    });
  });

  describe('DELETE /api/leases/[leaseId]', () => {
    it('should delete lease successfully', async () => {
      const mockResult = {
        deleted: true,
        regenerated: true
      };

      mockLeasesService.deleteLease.mockResolvedValue({
        success: true,
        data: mockResult,
        error: null
      });

      const request = new NextRequest('http://localhost:3000/api/leases/lease-1', {
        method: 'DELETE'
      });

      const response = await DELETE(request, { params: { leaseId: 'lease-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toEqual(mockResult);
      expect(data.regenerated).toBe(true);
      expect(mockLeasesService.deleteLease).toHaveBeenCalledWith('lease-1');
    });

    it('should handle invalid lease ID', async () => {
      const request = new NextRequest('http://localhost:3000/api/leases/', {
        method: 'DELETE'
      });

      const response = await DELETE(request, { params: { leaseId: '' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Invalid lease ID');
    });

    it('should handle service errors', async () => {
      mockLeasesService.deleteLease.mockResolvedValue({
        success: false,
        data: null,
        error: 'Lease not found'
      });

      const request = new NextRequest('http://localhost:3000/api/leases/lease-1', {
        method: 'DELETE'
      });

      const response = await DELETE(request, { params: { leaseId: 'lease-1' } });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Lease not found');
    });

    it('should handle unexpected errors', async () => {
      mockLeasesService.deleteLease.mockRejectedValue(new Error('Unexpected error'));

      const request = new NextRequest('http://localhost:3000/api/leases/lease-1', {
        method: 'DELETE'
      });

      const response = await DELETE(request, { params: { leaseId: 'lease-1' } });
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Unexpected error');
    });
  });
});
