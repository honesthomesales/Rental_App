import { test, expect } from '@playwright/test';

test.describe('Late Tenants Page', () => {
  test.beforeEach(async ({ page }) => {
    // Mock the API responses
    await page.route('**/api/arrears/late-tenants', async (route) => {
      const mockData = [
        {
          tenant_id: 'tenant-1',
          property_id: 'property-1',
          lease_id: 'lease-1',
          first_name: 'John',
          last_name: 'Doe',
          email: 'john@example.com',
          phone: '555-0123',
          property_name: 'Test Property',
          property_address: '123 Main St',
          city: 'Test City',
          state: 'TS',
          zip_code: '12345',
          monthly_rent: 1000,
          rent_cadence: 'monthly',
          lease_start_date: '2025-01-01',
          lease_end_date: '2025-12-31',
          first_late_month: '2025-01',
          last_due_date: '2025-01-01',
          late_periods: 2,
          billed_total: 2000,
          alloc_rent: 500,
          alloc_late: 100,
          balance_due: 1400
        },
        {
          tenant_id: 'tenant-2',
          property_id: 'property-2',
          lease_id: 'lease-2',
          first_name: 'Jane',
          last_name: 'Smith',
          email: 'jane@example.com',
          phone: '555-0456',
          property_name: 'Another Property',
          property_address: '456 Oak Ave',
          city: 'Test City',
          state: 'TS',
          zip_code: '12345',
          monthly_rent: 1200,
          rent_cadence: 'monthly',
          lease_start_date: '2025-01-01',
          lease_end_date: '2025-12-31',
          first_late_month: '2025-02',
          last_due_date: '2025-02-01',
          late_periods: 1,
          billed_total: 1200,
          alloc_rent: 0,
          alloc_late: 0,
          balance_due: 1200
        }
      ];

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: mockData
        })
      });
    });

    await page.route('**/api/arrears/leases/lease-1/periods', async (route) => {
      const mockPeriods = [
        {
          month: '2025-01',
          tenant_id: 'tenant-1',
          property_id: 'property-1',
          lease_id: 'lease-1',
          rent_period_id: 'period-1',
          billed_rent: 1000,
          billed_late_fees: 50,
          billed_total: 1050,
          alloc_rent: 500,
          alloc_late: 50,
          balance_due: 500,
          due_date: '2025-01-01',
          period_status: 'late',
          is_late: true,
          first_name: 'John',
          last_name: 'Doe',
          property_name: 'Test Property',
          property_address: '123 Main St'
        },
        {
          month: '2025-02',
          tenant_id: 'tenant-1',
          property_id: 'property-1',
          lease_id: 'lease-1',
          rent_period_id: 'period-2',
          billed_rent: 1000,
          billed_late_fees: 50,
          billed_total: 1050,
          alloc_rent: 0,
          alloc_late: 0,
          balance_due: 1050,
          due_date: '2025-02-01',
          period_status: 'late',
          is_late: true,
          first_name: 'John',
          last_name: 'Doe',
          property_name: 'Test Property',
          property_address: '123 Main St'
        }
      ];

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: mockPeriods
        })
      });
    });
  });

  test('should display late tenants table with canonical data', async ({ page }) => {
    await page.goto('/late-tenants');

    // Wait for the page to load
    await expect(page.locator('h1')).toContainText('Late Tenants');

    // Check that the table is displayed
    const table = page.locator('table');
    await expect(table).toBeVisible();

    // Check table headers
    await expect(page.locator('th:has-text("Tenant")')).toBeVisible();
    await expect(page.locator('th:has-text("Property")')).toBeVisible();
    await expect(page.locator('th:has-text("First Late Month")')).toBeVisible();
    await expect(page.locator('th:has-text("Last Due Date")')).toBeVisible();
    await expect(page.locator('th:has-text("Late Periods")')).toBeVisible();
    await expect(page.locator('th:has-text("Billed")')).toBeVisible();
    await expect(page.locator('th:has-text("Allocated (Rent+Late)")')).toBeVisible();
    await expect(page.locator('th:has-text("Balance Due")')).toBeVisible();
    await expect(page.locator('th:has-text("Actions")')).toBeVisible();

    // Check that at least one row is displayed
    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(2);

    // Check first row data
    const firstRow = rows.first();
    await expect(firstRow.locator('td').nth(0)).toContainText('John Doe');
    await expect(firstRow.locator('td').nth(1)).toContainText('Test Property');
    await expect(firstRow.locator('td').nth(2)).toContainText('2025-01');
    await expect(firstRow.locator('td').nth(3)).toContainText('2025-01-01');
    await expect(firstRow.locator('td').nth(4)).toContainText('2');
    await expect(firstRow.locator('td').nth(5)).toContainText('$2,000');
    await expect(firstRow.locator('td').nth(6)).toContainText('$600');
    await expect(firstRow.locator('td').nth(7)).toContainText('$1,400');

    // Check second row data
    const secondRow = rows.nth(1);
    await expect(secondRow.locator('td').nth(0)).toContainText('Jane Smith');
    await expect(secondRow.locator('td').nth(1)).toContainText('Another Property');
    await expect(secondRow.locator('td').nth(2)).toContainText('2025-02');
    await expect(secondRow.locator('td').nth(3)).toContainText('2025-02-01');
    await expect(secondRow.locator('td').nth(4)).toContainText('1');
    await expect(secondRow.locator('td').nth(5)).toContainText('$1,200');
    await expect(secondRow.locator('td').nth(6)).toContainText('$0');
    await expect(secondRow.locator('td').nth(7)).toContainText('$1,200');
  });

  test('should navigate to lease periods when clicking View Periods', async ({ page }) => {
    await page.goto('/late-tenants');

    // Wait for the page to load
    await expect(page.locator('h1')).toContainText('Late Tenants');

    // Click the "View Periods" button for the first tenant
    const viewPeriodsButton = page.locator('button:has-text("View Periods")').first();
    await expect(viewPeriodsButton).toBeVisible();
    await viewPeriodsButton.click();

    // Should navigate to the lease arrears page
    await expect(page).toHaveURL(/\/leases\/lease-1\/arrears/);

    // Check that the lease details are displayed
    await expect(page.locator('h1')).toContainText('John Doe');
    await expect(page.locator('text=Test Property')).toBeVisible();

    // Check that the late periods table is displayed
    await expect(page.locator('h2:has-text("Late Periods")')).toBeVisible();
    const periodsTable = page.locator('table');
    await expect(periodsTable).toBeVisible();

    // Check table headers for periods
    await expect(page.locator('th:has-text("Period")')).toBeVisible();
    await expect(page.locator('th:has-text("Due Date")')).toBeVisible();
    await expect(page.locator('th:has-text("Billed Total")')).toBeVisible();
    await expect(page.locator('th:has-text("Allocated Rent")')).toBeVisible();
    await expect(page.locator('th:has-text("Allocated Late")')).toBeVisible();
    await expect(page.locator('th:has-text("Balance Due")')).toBeVisible();
    await expect(page.locator('th:has-text("Status")')).toBeVisible();

    // Check that periods are displayed
    const periodRows = page.locator('tbody tr');
    await expect(periodRows).toHaveCount(2);

    // Check first period data
    const firstPeriod = periodRows.first();
    await expect(firstPeriod.locator('td').nth(0)).toContainText('2025-01');
    await expect(firstPeriod.locator('td').nth(1)).toContainText('1/1/2025');
    await expect(firstPeriod.locator('td').nth(2)).toContainText('$1,050');
    await expect(firstPeriod.locator('td').nth(3)).toContainText('$500');
    await expect(firstPeriod.locator('td').nth(4)).toContainText('$50');
    await expect(firstPeriod.locator('td').nth(5)).toContainText('$500');
    await expect(firstPeriod.locator('td').nth(6)).toContainText('Late');

    // Check second period data
    const secondPeriod = periodRows.nth(1);
    await expect(secondPeriod.locator('td').nth(0)).toContainText('2025-02');
    await expect(secondPeriod.locator('td').nth(1)).toContainText('2/1/2025');
    await expect(secondPeriod.locator('td').nth(2)).toContainText('$1,050');
    await expect(secondPeriod.locator('td').nth(3)).toContainText('$0');
    await expect(secondPeriod.locator('td').nth(4)).toContainText('$0');
    await expect(secondPeriod.locator('td').nth(5)).toContainText('$1,050');
    await expect(secondPeriod.locator('td').nth(6)).toContainText('Late');
  });

  test('should handle empty state when no late tenants', async ({ page }) => {
    // Mock empty response
    await page.route('**/api/arrears/late-tenants', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: []
        })
      });
    });

    await page.goto('/late-tenants');

    // Wait for the page to load
    await expect(page.locator('h1')).toContainText('Late Tenants');

    // Check that empty state is displayed
    await expect(page.locator('text=No late tenants found')).toBeVisible();
    await expect(page.locator('text=All tenants are up to date with their payments')).toBeVisible();
  });

  test('should handle API errors gracefully', async ({ page }) => {
    // Mock error response
    await page.route('**/api/arrears/late-tenants', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: 'Database connection failed'
        })
      });
    });

    await page.goto('/late-tenants');

    // Wait for the page to load
    await expect(page.locator('h1')).toContainText('Late Tenants');

    // Check that error state is displayed
    await expect(page.locator('text=Error loading late tenants')).toBeVisible();
  });
});
