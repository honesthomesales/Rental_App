# PLAN: Unify Arrears/Late Logic and Fix Late Tenants Page

## Phase 0 - Discovery Results

### Database Schema Inventory

**✅ Core Tables Exist:**
- `RENT_payments` - Payment records (5+ records found)
- `RENT_payment_allocations` - Payment allocations to rent periods (5+ records found) 
- `RENT_leases` - Lease information (5+ records found)
- `RENT_rent_periods` - Rent period tracking (5+ records found)
- `RENT_tenants` - Tenant information (5+ records found)
- `RENT_properties` - Property information

**❌ Missing Views:**
- `late_tenants_view` - Does not exist (relation not found)
- `RENT_ar_late_tenants_v` - Does not exist (relation not found)

**Key Findings:**
1. **Data exists** - All core tables have data (5+ records each)
2. **Views missing** - The canonical late tenants views don't exist in the database
3. **Schema inconsistencies** - Some rent periods have `rent_amount` missing (shows 0 in sample)
4. **Allocation data exists** - Payment allocations are working with proper `amount_to_rent` and `amount_to_late_fee` fields

### Codebase Inventory

**Current Late Tenants Implementation:**
- `TenantsService.getLateTenants()` tries to query `late_tenants_view` (which doesn't exist)
- Falls back to complex client-side calculations in `calculateTotalLatePayments()`
- Multiple duplicate logic paths in `apps/web/lib/utils.ts` and `packages/api/src/services/tenants.ts`
- Late Tenants page shows 0 results because the view doesn't exist

**Duplicate Logic Found:**
1. **TenantsService.getLateTenants()** - Queries non-existent view
2. **TenantsService.calculateTotalLatePayments()** - Complex client-side calculation
3. **apps/web/lib/utils.ts** - Duplicate calculation functions
4. **Late Tenants page** - Multiple fallback calculation methods

## The Canonical Pipeline We Will Enforce

### Single Source of Truth
- **Payments**: `RENT_payments` table
- **Allocations**: `RENT_payment_allocations` table (money keys: `amount_to_rent`, `amount_to_late_fee` only)
- **Leases**: `RENT_leases` table (start/end dates, cadence, due day, amount per period)
- **Owed periods**: `RENT_rent_periods` table (created/updated off leases; joined to allocations for balances)

### Canonical View: `RENT_ar_late_tenants_v`
- Starts from `RENT_rent_periods`
- Left joins `RENT_payment_allocations` by `rent_period_id`
- Sums only `amount_to_rent` + `amount_to_late_fee`
- Computes `billed_total` from period fields
- `balance_due = billed_total - (alloc_rent + alloc_late)`
- Applies grace logic: late if `current_date > (due_date + grace_days)`
- Emits: month, property_id, lease_id, rent_period_id, billed_total, alloc_rent, alloc_late, balance_due, due_date, grace_days, is_late

## Files to Change

### Phase 1 - DB Migrations
- **Create**: `supabase/migrations/020_canonical_arrears_and_late_view.sql`
  - Add missing columns to `RENT_leases` (rent_due_day, deleted_at, updated_at)
  - Create `generate_rent_periods_for_lease()` and `regenerate_rent_periods_for_lease()` functions
  - Create `RENT_ar_late_tenants_v` canonical view
  - Add lease update/delete triggers
  - Add helpful indexes

### Phase 2 - Data Access Layer
- **Create**: `packages/api/src/lib/queries/lateTenants.ts`
  - `getLateTenants()` function using canonical view
  - Type definitions for `LateTenantRow`
  - Single helper for arrears totals

### Phase 3 - Refactor UI/API
- **Update**: `packages/api/src/services/tenants.ts`
  - Replace `getLateTenants()` to use canonical view
  - Remove duplicate calculation methods
- **Update**: `apps/web/app/late-tenants/page.tsx`
  - Remove early-return guards that zero out results
  - Use canonical data source
- **Update**: `apps/web/app/late-payments/page.tsx`
  - Use same canonical source
- **Update**: `apps/web/app/page.tsx` (Dashboard)
  - Use canonical view for KPIs

### Phase 4 - Tests
- **Create**: Database contract tests
- **Create**: Unit tests for `getLateTenants`
- **Create**: Integration tests for Late Tenants page

## Acceptance Criteria

1. **Late Tenants page shows rows** that match direct SQL query of the view
2. **All app pages use same canonical source** (no duplicate tables)
3. **Lease update/delete works**:
   - Updating cadence/dates/amount regenerates periods
   - Soft-delete marks lease terminated and hides future periods
   - Hard-delete blocked if allocations exist
4. **Safe numeric handling** - no cast errors
5. **Performance acceptable** - check explain on view

## Migration Strategy

1. **Idempotent migrations** - All DDL uses `IF EXISTS`/`IF NOT EXISTS`
2. **Adapt to real column names** - Discovered actual schema during Phase 0
3. **Safe casting** - Never sum timestamps/IDs
4. **RLS permissions** - Allow app to read new canonical view(s)

## Next Steps

1. Create migration `020_canonical_arrears_and_late_view.sql`
2. Create unified data access layer
3. Refactor all UI/API to use canonical view
4. Add comprehensive tests
5. Verify acceptance criteria

---

**Status**: Phase 0 Complete ✅  
**Next**: Phase 1 - Create canonical arrears migration
