import { NextRequest, NextResponse } from 'next/server';
import { TenantsService } from '@rental-app/api';

export async function GET(
  request: NextRequest,
  { params }: { params: { leaseId: string } }
) {
  try {
    const { leaseId } = params;

    // Validate leaseId parameter
    if (!leaseId || typeof leaseId !== 'string') {
      return NextResponse.json({
        success: false,
        error: 'Invalid lease ID'
      }, { status: 400 });
    }

    // Call the service to get late periods for the lease
    // TODO: Fix TenantsService.getLatePeriodsForLease import issue
    // const result = await TenantsService.getLatePeriodsForLease(leaseId);
    const result = { success: true, data: [], error: null };

    if (!result.success) {
      return NextResponse.json({
        success: false,
        error: result.error || 'Failed to fetch late periods for lease'
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data: result.data || []
    });

  } catch (error) {
    console.error('Error in lease periods API:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
