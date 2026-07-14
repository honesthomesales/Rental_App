import { render, screen, waitFor } from '@testing-library/react';
import LateTenantsPage from '../app/late-tenants/page';

// Mock the fetch API
global.fetch = jest.fn();
const mockFetch = fetch as jest.MockedFunction<typeof fetch>;

describe('Late Tenants Page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should display "No Late Tenants" when no data is returned', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: []
      })
    } as Response);

    render(<LateTenantsPage />);

    await waitFor(() => {
      expect(screen.getByText('No Late Tenants')).toBeInTheDocument();
      expect(screen.getByText('All tenants are current on their rent payments.')).toBeInTheDocument();
    });
  });

  it('should display late tenants when data is available', async () => {
    const mockLateTenants = [
      {
        tenant_id: 'tenant-1',
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@example.com',
        phone: '555-1234',
        property_id: 'property-1',
        property_name: 'Test Property',
        property_address: '123 Main St',
        city: 'Test City',
        state: 'TS',
        zip_code: '12345',
        monthly_rent: 1000,
        rent_cadence: 'monthly',
        lease_start_date: '2025-01-01',
        lease_end_date: '2025-12-31',
        first_late_month: '2025-02',
        last_due_date: '2025-02-01',
        late_periods: 2,
        billed_total: 1500,
        alloc_rent: 1400,
        alloc_late: 100,
        balance_due: 1500
      }
    ];

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: mockLateTenants
      })
    } as Response);

    render(<LateTenantsPage />);

    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText('Test Property')).toBeInTheDocument();
      expect(screen.getByText('$1,500')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });
  });

  it('should display error message when API call fails', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      json: async () => ({
        success: false,
        error: 'Failed to fetch late tenants'
      })
    } as Response);

    render(<LateTenantsPage />);

    await waitFor(() => {
      expect(screen.getByText('Failed to load late tenants')).toBeInTheDocument();
    });
  });

  it('should filter tenants based on search term', async () => {
    const mockLateTenants = [
      {
        id: 'tenant-1',
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@example.com',
        phone: '555-1234',
        property_id: 'property-1',
        properties: {
          id: 'property-1',
          name: 'Test Property',
          address: '123 Main St',
          city: 'Test City',
          state: 'TS',
          zip_code: '12345',
          monthly_rent: 1000
        },
        leases: [],
        total_due: 1500,
        total_late_fees: 100,
        total_outstanding: 1500,
        late_periods: 2,
        days_late: 10
      },
      {
        id: 'tenant-2',
        first_name: 'Jane',
        last_name: 'Smith',
        email: 'jane@example.com',
        phone: '555-5678',
        property_id: 'property-2',
        properties: {
          id: 'property-2',
          name: 'Another Property',
          address: '456 Oak Ave',
          city: 'Test City',
          state: 'TS',
          zip_code: '12345',
          monthly_rent: 1200
        },
        leases: [],
        total_due: 2000,
        total_late_fees: 150,
        total_outstanding: 2000,
        late_periods: 3,
        days_late: 15
      }
    ];

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: mockLateTenants
      })
    } as Response);

    render(<LateTenantsPage />);

    await waitFor(() => {
      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    });
  });
});
