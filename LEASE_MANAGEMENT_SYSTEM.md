# Lease Management System Documentation

## Overview

This document describes the comprehensive lease management system that has been implemented to provide accurate, consistent data across all components of the rental application.

## Data Architecture

### Source of Truth Design

The system follows a clear hierarchy of data sources:

1. **RENT_leases** - Source of truth for lease terms
   - Lease start/end dates
   - Rent amount and cadence (weekly, bi-weekly, monthly)
   - Rent due day (day of month for monthly, day of week for others)
   - Late fee amounts
   - Lease status

2. **RENT_payments** - Source of truth for all payments
   - Payment amounts and dates
   - Payment types (rent, late fees, etc.)
   - Tenant and property associations

3. **RENT_rent_periods** - Calculated periods based on lease terms
   - Individual rent periods generated from lease terms
   - Payment status for each period (unpaid, partial, paid, overdue)
   - Amount paid vs. amount due for each period

4. **RENT_payment_allocations** - Links payments to specific rent periods
   - Allocates payment amounts to specific rent periods
   - Tracks rent vs. late fee allocations

## Database Schema

### Key Tables

#### RENT_leases
```sql
- id (UUID, Primary Key)
- tenant_id (UUID, Foreign Key)
- property_id (UUID, Foreign Key)
- lease_start_date (DATE)
- lease_end_date (DATE)
- rent (DECIMAL)
- rent_cadence (VARCHAR) -- 'monthly', 'weekly', 'bi-weekly'
- rent_due_day (INTEGER) -- Day of month (1-31) for monthly, day of week (1-7) for others
- move_in_fee (DECIMAL)
- late_fee_amount (DECIMAL)
- status (VARCHAR) -- 'active', 'expired', 'terminated', 'pending'
- notes (TEXT)
- created_at, updated_at (TIMESTAMP)
```

#### RENT_rent_periods
```sql
- id (UUID, Primary Key)
- tenant_id (UUID, Foreign Key)
- property_id (UUID, Foreign Key)
- lease_id (UUID, Foreign Key)
- period_due_date (DATE)
- rent_amount (DECIMAL)
- rent_cadence (VARCHAR)
- rent_due_day (INTEGER)
- status (VARCHAR) -- 'unpaid', 'partial', 'paid', 'overdue'
- amount_paid (DECIMAL)
- late_fee_applied (DECIMAL)
- late_fee_waived (DECIMAL)
- created_at, updated_at (TIMESTAMP)
```

#### RENT_payments
```sql
- id (UUID, Primary Key)
- property_id (UUID, Foreign Key)
- tenant_id (UUID, Foreign Key)
- payment_date (DATE)
- amount (DECIMAL)
- payment_type (VARCHAR) -- 'rent_payment', 'late_fee', etc.
- notes (TEXT)
- created_at, updated_at (TIMESTAMP)
```

#### RENT_payment_allocations
```sql
- id (UUID, Primary Key)
- payment_id (UUID, Foreign Key)
- rent_period_id (UUID, Foreign Key)
- tenant_id (UUID, Foreign Key)
- amount_to_rent (DECIMAL)
- amount_to_late_fee (DECIMAL)
- created_at (TIMESTAMP)
```

### Database Functions

#### generate_rent_periods_for_lease(lease_id)
- Generates all rent periods for a lease based on its terms
- Calculates correct rent amounts based on cadence
- Sets proper due dates based on rent_due_day
- Returns number of periods created

#### get_tenant_balance(tenant_uuid)
- Returns comprehensive balance information for a tenant
- Calculates total due, total paid, outstanding balance
- Counts late and overdue periods
- Returns overdue amount

#### update_rent_period_status()
- Trigger function that updates rent period status when payments are allocated
- Automatically calculates if periods are paid, partial, unpaid, or overdue
- Updates amount_paid based on payment allocations

### Database Views

#### late_tenants_view
- Provides a single source of truth for late tenant information
- Uses rent periods to calculate outstanding balances
- Includes tenant, property, and lease information
- Automatically updates when rent periods change

## API Services

### LeasesService
- **create()** - Creates lease and generates rent periods
- **update()** - Updates lease and regenerates rent periods
- **delete()** - Deletes lease and all associated rent periods
- **getAll()** - Retrieves leases with related data
- **getById()** - Gets single lease with full details

### RentPeriodsService
- **generateRentPeriodsForLease()** - Uses database function to create periods
- **getTenantRentPeriods()** - Gets all periods for a tenant
- **getLeaseRentPeriods()** - Gets all periods for a lease
- **getLateTenants()** - Uses late_tenants_view for accurate data
- **updatePeriodWithPayment()** - Updates period when payment is made
- **getTenantRentPeriodSummary()** - Gets comprehensive balance info

### PaymentsService
- **createPayment()** - Creates payment and auto-allocates to rent periods
- **getAll()** - Retrieves all payments
- **getByTenant()** - Gets payments for specific tenant

### TenantsService
- **getLateTenants()** - Uses late_tenants_view for accurate late tenant data
- **getAll()** - Retrieves tenants with lease and payment information

## Frontend Components

### Lease Management
- **LeasesPage** - Lists all leases with rent period information
- **LeaseModal** - Create/edit lease with rent_due_day support
- **LeaseForm** - Comprehensive lease creation/editing

### Payment Management
- **PaymentsPage** - Payment grid with auto-allocation
- **PaymentModal** - Payment creation with automatic period allocation

### Tenant Management
- **LateTenantsPage** - Uses rent periods for accurate late tenant display
- **TenantDetailPage** - Shows comprehensive tenant information

## Key Features

### 1. Automatic Rent Period Generation
- When a lease is created or updated, rent periods are automatically generated
- Periods are calculated based on lease start/end dates and cadence
- Rent amounts are properly calculated for weekly/bi-weekly cadences

### 2. Payment Allocation
- Payments are automatically allocated to the oldest unpaid periods first
- Supports partial payments and late fee allocations
- Maintains accurate payment history per period

### 3. Real-time Status Updates
- Rent period status updates automatically when payments are made
- Late status is calculated based on due dates vs. current date
- Outstanding balances are always current

### 4. Comprehensive Reporting
- Late tenants view provides accurate, real-time data
- Payment summaries show detailed breakdown by period
- Lease management shows complete payment history

## Data Consistency

### Single Source of Truth
- **Lease terms**: RENT_leases table
- **Payments**: RENT_payments table
- **Period calculations**: RENT_rent_periods table
- **Late tenant data**: late_tenants_view

### Automatic Updates
- Database triggers ensure data consistency
- API services maintain referential integrity
- Frontend components always display current data

### Validation
- All lease operations validate required fields
- Payment allocations are validated against available periods
- Database constraints prevent invalid data

## Usage Examples

### Creating a New Lease
```javascript
const leaseData = {
  tenant_id: 'tenant-uuid',
  property_id: 'property-uuid',
  lease_start_date: '2024-01-01',
  lease_end_date: '2024-12-31',
  rent: 1200,
  rent_cadence: 'monthly',
  rent_due_day: 1,
  late_fee_amount: 50
};

const response = await LeasesService.create(leaseData);
// Automatically generates 12 rent periods
```

### Recording a Payment
```javascript
const paymentData = {
  tenant_id: 'tenant-uuid',
  property_id: 'property-uuid',
  amount: 1200,
  payment_type: 'rent_payment',
  payment_date: '2024-01-15'
};

const response = await PaymentsService.createPayment(paymentData);
// Automatically allocates to oldest unpaid period
```

### Getting Late Tenants
```javascript
const response = await TenantsService.getLateTenants();
// Returns accurate data from rent periods
```

## Migration Notes

### Database Migration
The system includes migration `016_lease_management_consistency.sql` that:
- Adds missing columns to existing tables
- Creates database functions for period generation
- Creates views for accurate reporting
- Sets up triggers for automatic updates
- Generates rent periods for existing active leases

### API Updates
- All services updated to use new data sources
- Payment allocation integrated into payment creation
- Late tenant calculation uses rent periods

### Frontend Updates
- Lease forms include rent_due_day field
- Payment displays show period-based information
- Late tenant pages use accurate data sources

## Testing

Run the integration test to verify the system:
```bash
node test_lease_management_integration.js
```

This test verifies:
- Database functions work correctly
- Views are accessible
- Lease creation and period generation
- Payment allocation system
- Data consistency across all components

## Benefits

1. **Accuracy**: Single source of truth eliminates data inconsistencies
2. **Automation**: Automatic period generation and payment allocation
3. **Real-time**: Always current payment status and balances
4. **Comprehensive**: Complete payment history and reporting
5. **Scalable**: Handles multiple cadences and complex scenarios
6. **Maintainable**: Clear separation of concerns and data flow
