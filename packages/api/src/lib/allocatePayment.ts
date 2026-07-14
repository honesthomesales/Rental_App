import { SupabaseClient } from '@supabase/supabase-js';
import { createApiResponse, handleSupabaseError } from '../client';
// Removed period-related imports - using simplified logic

export interface PaymentAllocation {
  id: string;
  payment_id: string;
  rent_period_id: string;
  amount_to_late_fee: number;
  amount_to_rent: number;
  applied_at: string;
}

export interface AllocationSummary {
  totalPeriodsCovered: number;
  totalAmountAllocated: number;
  allocations: PaymentAllocation[];
  lateFeesApplied: number;
  rentApplied: number;
  futurePeriodsCreated: number;
}

/**
 * Allocate a payment to rent periods using FIFO method
 * This function is idempotent - if allocations exist for paymentId, return them
 */
export async function allocatePayment(
  supabase: SupabaseClient,
  paymentId: string
): Promise<{ success: boolean; data?: AllocationSummary | null; error?: string | null }> {
  try {
    // Check if allocations already exist for this payment (idempotency)
    const { data: existingAllocations, error: checkError } = await supabase
      .from('RENT_payment_allocations')
      .select('*')
      .eq('payment_id', paymentId);

    if (checkError) {
      return createApiResponse(null, `Error checking existing allocations: ${checkError.message}`);
    }

    if (existingAllocations && existingAllocations.length > 0) {
      // Return existing allocations
      const summary = createAllocationSummary(existingAllocations);
      return createApiResponse(summary);
    }

    // Get the payment details
    const { data: payment, error: paymentError } = await supabase
      .from('RENT_payments')
      .select('*')
      .eq('id', paymentId)
      .single();

    if (paymentError || !payment) {
      return createApiResponse(null, `Payment not found: ${paymentError?.message || 'Unknown error'}`);
    }

    // Update payment with date_paid
    const { error: updateError } = await supabase
      .from('RENT_payments')
      .update({ date_paid: payment.payment_date })
      .eq('id', paymentId);

    if (updateError) {
      return createApiResponse(null, `Error updating payment date_paid: ${updateError.message}`);
    }

    // Get the tenant's rent periods (unpaid/partial, ordered by due date)
    const { data: rentPeriods, error: periodsError } = await supabase
      .from('RENT_rent_periods')
      .select(`
        *,
        RENT_leases!RENT_rent_periods_lease_id_fkey(rent_cadence, rent)
      `)
      .eq('tenant_id', payment.tenant_id)
      .in('status', ['unpaid', 'partial'])
      .order('period_due_date', { ascending: true });

    if (periodsError) {
      return createApiResponse(null, `Error loading rent periods: ${periodsError.message}`);
    }

    if (!rentPeriods || rentPeriods.length === 0) {
      return createApiResponse(null, 'No unpaid rent periods found for this tenant');
    }

    let remainingAmount = payment.amount;
    const allocations: PaymentAllocation[] = [];
    let lateFeesApplied = 0;
    let rentApplied = 0;
    let futurePeriodsCreated = 0;

    // Process each period in FIFO order
    for (const period of rentPeriods) {
      if (remainingAmount <= 0) break;

      const lease = period.RENT_leases;
      const cadence = lease?.rent_cadence || 'monthly';
      const rentAmount = lease?.rent || period.rent_amount || 0;
      
      // Simplified: no late fee calculation (period logic removed)
      let lateFeeAmount = 0;

      // Calculate how much is still owed for this period
      const rentOwed = Math.max(0, rentAmount - (period.amount_paid || 0));
      const totalOwed = rentOwed + lateFeeAmount;

      if (totalOwed <= 0) continue; // Period is already fully paid

      // Allocate payment to this period
      const amountToAllocate = Math.min(remainingAmount, totalOwed);
      const amountToLateFee = Math.min(amountToAllocate, lateFeeAmount);
      const amountToRent = amountToAllocate - amountToLateFee;

      // Create allocation record
      const allocation: Omit<PaymentAllocation, 'id'> = {
        payment_id: paymentId,
        rent_period_id: period.id,
        amount_to_late_fee: amountToLateFee,
        amount_to_rent: amountToRent,
        applied_at: new Date().toISOString()
      };

      // Insert allocation
      const { data: insertedAllocation, error: insertError } = await supabase
        .from('RENT_payment_allocations')
        .insert(allocation)
        .select()
        .single();

      if (insertError) {
        return createApiResponse(null, `Error creating allocation: ${insertError.message}`);
      }

      allocations.push(insertedAllocation);

      // Update rent period
      const newAmountPaid = (period.amount_paid || 0) + amountToRent;
      const newLateFeeApplied = (period.late_fee_applied || 0) + amountToLateFee;
      
      let newStatus = period.status;
      if (newAmountPaid >= rentAmount && newLateFeeApplied >= lateFeeAmount) {
        newStatus = 'paid';
      } else if (newAmountPaid > 0 || newLateFeeApplied > 0) {
        newStatus = 'partial';
      }

      const { error: updatePeriodError } = await supabase
        .from('RENT_rent_periods')
        .update({
          amount_paid: newAmountPaid,
          late_fee_applied: newLateFeeApplied,
          status: newStatus
        })
        .eq('id', period.id);

      if (updatePeriodError) {
        return createApiResponse(null, `Error updating rent period: ${updatePeriodError.message}`);
      }

      remainingAmount -= amountToAllocate;
      lateFeesApplied += amountToLateFee;
      rentApplied += amountToRent;
    }

    // If there's remaining amount, create future periods
    if (remainingAmount > 0) {
      const lastPeriod = rentPeriods[rentPeriods.length - 1];
      const lease = lastPeriod.RENT_leases;
      const cadence = lease?.rent_cadence || 'monthly';
      const rentAmount = lease?.rent || lastPeriod.rent_amount || 0;

      // Simplified: no future period generation (period logic removed)
      const periodsToCreate = 0;
      const futureDueDates: string[] = [];

      for (let i = 0; i < futureDueDates.length && remainingAmount > 0; i++) {
        const dueDate = futureDueDates[i];
        const amountForThisPeriod = Math.min(remainingAmount, rentAmount);

        // Create future rent period
        const { data: futurePeriod, error: createPeriodError } = await supabase
          .from('RENT_rent_periods')
          .insert({
            tenant_id: payment.tenant_id,
            property_id: payment.property_id,
            lease_id: lastPeriod.lease_id,
            period_due_date: dueDate,
            rent_amount: rentAmount,
            rent_cadence: cadence,
            status: amountForThisPeriod >= rentAmount ? 'paid' : 'partial',
            amount_paid: amountForThisPeriod,
            late_fee_applied: 0,
            late_fee_waived: false
          })
          .select()
          .single();

        if (createPeriodError) {
          return createApiResponse(null, `Error creating future period: ${createPeriodError.message}`);
        }

        // Create allocation for future period
        const futureAllocation: Omit<PaymentAllocation, 'id'> = {
          payment_id: paymentId,
          rent_period_id: futurePeriod.id,
          amount_to_late_fee: 0,
          amount_to_rent: amountForThisPeriod,
          applied_at: new Date().toISOString()
        };

        const { data: insertedFutureAllocation, error: insertFutureError } = await supabase
          .from('RENT_payment_allocations')
          .insert(futureAllocation)
          .select()
          .single();

        if (insertFutureError) {
          return createApiResponse(null, `Error creating future allocation: ${insertFutureError.message}`);
        }

        allocations.push(insertedFutureAllocation);
        remainingAmount -= amountForThisPeriod;
        rentApplied += amountForThisPeriod;
        futurePeriodsCreated++;
      }
    }

    // Save allocation summary to payment notes
    const summary = createAllocationSummary(allocations);
    const notes = JSON.stringify({
      allocation_summary: summary,
      processed_at: new Date().toISOString()
    });

    const { error: notesError } = await supabase
      .from('RENT_payments')
      .update({ notes })
      .eq('id', paymentId);

    if (notesError) {
      console.warn('Warning: Could not update payment notes:', notesError.message);
    }

    return createApiResponse(summary);

  } catch (error) {
    return { success: false, error: handleSupabaseError(error) };
  }
}

function createAllocationSummary(allocations: PaymentAllocation[]): AllocationSummary {
  const totalAmountAllocated = allocations.reduce((sum, alloc) => 
    sum + alloc.amount_to_late_fee + alloc.amount_to_rent, 0);
  
  const lateFeesApplied = allocations.reduce((sum, alloc) => 
    sum + alloc.amount_to_late_fee, 0);
  
  const rentApplied = allocations.reduce((sum, alloc) => 
    sum + alloc.amount_to_rent, 0);

  return {
    totalPeriodsCovered: allocations.length,
    totalAmountAllocated,
    allocations,
    lateFeesApplied,
    rentApplied,
    futurePeriodsCreated: allocations.filter(alloc => alloc.amount_to_late_fee === 0 && alloc.amount_to_rent > 0).length
  };
}
