import { getSupabaseClient } from '../client';
import { RentPeriodsService } from '../services/rentPeriods';

interface LegacyLease {
  id: string;
  tenant_id: string;
  property_id: string;
  lease_start_date: string;
  lease_end_date: string;
  rent: number;
  rent_cadence: string;
  rent_due_day: number;
}

/**
 * Fix legacy leases by generating rent periods for all existing leases
 */
export async function fixLegacyLeases(): Promise<{
  success: boolean;
  message: string;
  leasesProcessed: number;
  totalPeriodsCreated: number;
  errors: string[];
}> {
  const supabase = getSupabaseClient();
  const errors: string[] = [];
  let leasesProcessed = 0;
  let totalPeriodsCreated = 0;

  try {
    console.log('Starting legacy leases fix...');

    // Get all active leases that don't have rent periods
    const { data: leases, error: leasesError } = await supabase!
      .from('RENT_leases')
      .select(`
        id,
        tenant_id,
        property_id,
        lease_start_date,
        lease_end_date,
        rent,
        rent_cadence,
        rent_due_day
      `)
      .eq('status', 'active')
      .not('id', 'in', 
        supabase!
          .from('RENT_rent_periods')
          .select('lease_id')
      );

    if (leasesError) {
      throw new Error(`Failed to fetch leases: ${leasesError.message}`);
    }

    if (!leases || leases.length === 0) {
      return {
        success: true,
        message: 'No legacy leases found that need rent periods',
        leasesProcessed: 0,
        totalPeriodsCreated: 0,
        errors: []
      };
    }

    console.log(`Found ${leases.length} legacy leases to process`);

    // Process each lease
    for (const lease of leases as LegacyLease[]) {
      try {
        console.log(`Processing lease ${lease.id}...`);

        const result = await RentPeriodsService.generateRentPeriods(
          lease.id,
          lease.tenant_id,
          lease.property_id,
          lease.lease_start_date,
          lease.lease_end_date,
          lease.rent,
          lease.rent_cadence,
          lease.rent_due_day || 1
        );

        if (result.success && result.data) {
          totalPeriodsCreated += result.data.periodsCreated;
          leasesProcessed++;
          console.log(`✅ Lease ${lease.id}: Created ${result.data.periodsCreated} periods`);
        } else {
          const error = `Failed to generate periods for lease ${lease.id}: ${result.error}`;
          errors.push(error);
          console.error(`❌ ${error}`);
        }
      } catch (error) {
        const errorMsg = `Error processing lease ${lease.id}: ${error}`;
        errors.push(errorMsg);
        console.error(`❌ ${errorMsg}`);
      }
    }

    const message = `Processed ${leasesProcessed} leases, created ${totalPeriodsCreated} total periods`;
    console.log(`✅ ${message}`);

    return {
      success: true,
      message,
      leasesProcessed,
      totalPeriodsCreated,
      errors
    };

  } catch (error) {
    const errorMsg = `Failed to fix legacy leases: ${error}`;
    console.error(`❌ ${errorMsg}`);
    return {
      success: false,
      message: errorMsg,
      leasesProcessed,
      totalPeriodsCreated,
      errors: [...errors, errorMsg]
    };
  }
}

/**
 * Check the status of rent periods for all leases
 */
export async function checkRentPeriodsStatus(): Promise<{
  totalLeases: number;
  leasesWithPeriods: number;
  leasesWithoutPeriods: number;
  totalPeriods: number;
  details: Array<{
    leaseId: string;
    tenantName: string;
    propertyName: string;
    periodsCount: number;
    firstPeriod?: string;
    lastPeriod?: string;
  }>;
}> {
  const supabase = getSupabaseClient();

  try {
    // Get all active leases with their rent periods
    const { data: leases, error } = await supabase!
      .from('RENT_leases')
      .select(`
        id,
        tenant_id,
        property_id,
        RENT_tenants!inner(first_name, last_name),
        RENT_properties!inner(name),
        RENT_rent_periods(
          id,
          period_due_date,
          status
        )
      `)
      .eq('status', 'active');

    if (error) {
      throw new Error(`Failed to fetch leases: ${error.message}`);
    }

    const totalLeases = leases?.length || 0;
    let leasesWithPeriods = 0;
    let leasesWithoutPeriods = 0;
    let totalPeriods = 0;

    const details = (leases || []).map(lease => {
      const periods = lease.RENT_rent_periods || [];
      const periodsCount = periods.length;
      
      if (periodsCount > 0) {
        leasesWithPeriods++;
        totalPeriods += periodsCount;
      } else {
        leasesWithoutPeriods++;
      }

      const sortedPeriods = periods.sort((a: any, b: any) => 
        new Date(a.period_due_date).getTime() - new Date(b.period_due_date).getTime()
      );

      return {
        leaseId: lease.id,
        tenantName: `${lease.RENT_tenants.first_name} ${lease.RENT_tenants.last_name}`,
        propertyName: lease.RENT_properties.name,
        periodsCount,
        firstPeriod: periodsCount > 0 ? sortedPeriods[0].period_due_date : undefined,
        lastPeriod: periodsCount > 0 ? sortedPeriods[periodsCount - 1].period_due_date : undefined
      };
    });

    return {
      totalLeases,
      leasesWithPeriods,
      leasesWithoutPeriods,
      totalPeriods,
      details
    };

  } catch (error) {
    console.error('Error checking rent periods status:', error);
    throw error;
  }
}

// If running this script directly
if (require.main === module) {
  fixLegacyLeases()
    .then(result => {
      console.log('Legacy leases fix completed:', result);
      process.exit(result.success ? 0 : 1);
    })
    .catch(error => {
      console.error('Script failed:', error);
      process.exit(1);
    });
}
