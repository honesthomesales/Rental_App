import { NextRequest, NextResponse } from 'next/server';
import { fixLegacyLeases, checkRentPeriodsStatus } from '@rental-app/api/src/scripts/fixLegacyLeases';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action') || 'check';

    if (action === 'check') {
      // Check the current status
      const status = await checkRentPeriodsStatus();
      return NextResponse.json({
        success: true,
        data: status
      });
    } else if (action === 'fix') {
      // Fix legacy leases
      const result = await fixLegacyLeases();
      return NextResponse.json(result);
    } else {
      return NextResponse.json({
        success: false,
        error: 'Invalid action. Use "check" or "fix"'
      }, { status: 400 });
    }
  } catch (error) {
    console.error('Error in fix-legacy-leases API:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Always run the fix when POST is called
    const result = await fixLegacyLeases();
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error in fix-legacy-leases API:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
