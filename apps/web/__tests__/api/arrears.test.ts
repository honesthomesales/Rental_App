import { NextRequest } from 'next/server';
import { GET } from '../../app/api/arrears/late-tenants/route';

// Mock the TenantsService
jest.mock('@rental-app/api', () => ({
  TenantsService: {
    getLateTenants: jest.fn()
  }
}));

import { TenantsService } from '@rental-app/api';
const mockTenantsService = TenantsService as jest.Mocked<typeof TenantsService>;

describe('/api/arrears/late-tenants', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return late tenants data successfully', async () => {
    const mockData = [
      {
        tenant_id: 'tenant-1',
        first_name: 'John',
        last_name: 'Doe',
        property_name: 'Test Property',
        balance_due: 1000,
        late_periods: 2
      }
    ];

    mockTenantsService.getLateTenants.mockResolvedValue({
      success: true,
      data: mockData,
      error: null
    });

    const request = new NextRequest('http://localhost:3000/api/arrears/late-tenants');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.data).toEqual(mockData);
  });

  it('should handle query parameters correctly', async () => {
    const mockData = [
      {
        tenant_id: 'tenant-1',
        first_name: 'John',
        last_name: 'Doe',
        property_name: 'Test Property',
        balance_due: 1000,
        late_periods: 2
      }
    ];

    mockTenantsService.getLateTenants.mockResolvedValue({
      success: true,
      data: mockData,
      error: null
    });

    const request = new NextRequest('http://localhost:3000/api/arrears/late-tenants?tenantId=tenant-1&propertyId=property-1&limit=50');
    const response = await GET(request);

    expect(mockTenantsService.getLateTenants).toHaveBeenCalledWith({
      tenantId: 'tenant-1',
      propertyId: 'property-1',
      leaseId: undefined,
      limit: 50
    });
  });

  it('should validate limit parameter', async () => {
    const request = new NextRequest('http://localhost:3000/api/arrears/late-tenants?limit=2000');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.success).toBe(false);
    expect(data.error).toBe('Limit must be a number between 1 and 1000');
  });

  it('should handle service errors', async () => {
    mockTenantsService.getLateTenants.mockResolvedValue({
      success: false,
      data: null,
      error: 'Database connection failed'
    });

    const request = new NextRequest('http://localhost:3000/api/arrears/late-tenants');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.success).toBe(false);
    expect(data.error).toBe('Database connection failed');
  });

  it('should handle unexpected errors', async () => {
    mockTenantsService.getLateTenants.mockRejectedValue(new Error('Unexpected error'));

    const request = new NextRequest('http://localhost:3000/api/arrears/late-tenants');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.success).toBe(false);
    expect(data.error).toBe('Unexpected error');
  });
});
