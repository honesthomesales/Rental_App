'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { fetchLateTenantsRollup } from '../../lib/db/lateTenants'
import type { LateRollup } from '../../lib/db/lateTenants'
import { 
  AlertTriangle, 
  FileText, 
  Printer, 
  Calendar,
  DollarSign,
  Home,
  Search
} from 'lucide-react'
import toast from 'react-hot-toast'
import { LateTenantNotice } from '@/components/LateTenantNotice'

export default function LateTenantsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rows, setRows] = useState<LateRollup[]>([])
  const [selectedTenant, setSelectedTenant] = useState<any | null>(null)
  const [showNotice, setShowNotice] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')

  // Remove any extra effects/timers/retry loops.
  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await fetchLateTenantsRollup();
        if (!ac.signal.aborted) setRows(data);
      } catch (e) {
        if (!ac.signal.aborted) setError('Failed to load late tenants');
        console.error('Late tenants load error:', e);
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    })();
    return () => ac.abort();
  }, [])

  // Data comes pre-sorted from the API by balance_due DESC
  const calculateTotalDue = (tenant: LateRollup): number => {
    // Use the balance_due from the canonical database view
    return Number(tenant.balance_due) || 0;
  }

  const calculateDaysLate = (tenant: LateRollup): number => {
    // Fallback calculation - days_late not available in current type
    const lastPaymentDate = tenant.last_due_date ? new Date(tenant.last_due_date) : null
    const today = new Date()
    return lastPaymentDate ? Math.floor((today.getTime() - lastPaymentDate.getTime()) / (1000 * 60 * 60 * 24)) : 30
  }

  const getRentAmount = (tenant: LateRollup): number => {
    // Use the monthly_rent from the canonical view
    return Number(tenant.alloc_rent) || 0;
  }

  const getRentCadence = (tenant: LateRollup): string => {
    // Default to monthly - rent_cadence not available in current type
    return 'monthly';
  }

  const getLatePeriods = (tenant: LateRollup): number => {
    return tenant.late_periods || 0
  }

  // Calculate total amount due across all late tenants
  const calculateTotalDueAllProperties = (): number => {
    return filteredLateTenants.reduce((total, tenant) => {
      return total + calculateTotalDue(tenant)
    }, 0)
  }

  // Filter late tenants based on search term
  const filteredLateTenants = rows.filter(tenant => {
    const matchesSearch = 
      tenant.tenant?.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.tenant?.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.property?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.property?.address?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tenant.property?.city?.toLowerCase().includes(searchTerm.toLowerCase())

    return matchesSearch
  })

  const generateNotice = (tenant: LateRollup) => {
    // Convert LateRollup to LateTenant format for the notice component
    const lateTenant = {
      id: tenant.tenant_id,
      first_name: tenant.tenant?.first_name || '',
      last_name: tenant.tenant?.last_name || '',
      email: tenant.tenant?.email || '',
      phone: tenant.tenant?.phone || '',
      property_id: tenant.property_id,
      properties: {
        id: tenant.property_id,
        name: tenant.property?.name || '',
        address: tenant.property?.address || '',
        city: tenant.property?.city || '',
        state: tenant.property?.state || '',
        zip_code: tenant.property?.zip_code || '',
        monthly_rent: 0
      },
      total_due: Number(tenant.balance_due) || 0,
      days_late: calculateDaysLate(tenant),
      late_periods: tenant.late_periods || 0,
      total_late_fees: Number(tenant.alloc_late) || 0,
      total_outstanding: Number(tenant.balance_due) || 0
    }
    setSelectedTenant(lateTenant as any)
    setShowNotice(true)
  }

  const printNotice = () => {
    window.print()
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Data</h3>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Late Tenants</h1>
              <p className="text-gray-600">Tenants more than 5 days late on rent</p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-sm text-gray-600">Total Due All Properties</p>
                <p className="text-2xl font-bold text-red-600">${calculateTotalDueAllProperties().toLocaleString()}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-600">Total Late Tenants</p>
                <p className="text-2xl font-bold text-red-600">{filteredLateTenants.length}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Search Bar */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                <input
                  type="text"
                  placeholder="Search by tenant name, property name, or address..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {filteredLateTenants.length === 0 ? (
          <div className="card">
            <div className="card-content text-center py-12">
              <AlertTriangle className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                {searchTerm ? 'No Late Tenants Found' : 'No Late Tenants'}
              </h3>
              <p className="text-gray-600">
                {searchTerm 
                  ? 'Try adjusting your search criteria.'
                  : 'All tenants are current on their rent payments.'
                }
              </p>
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="card-header">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="card-title">Late Tenants</h2>
                  <p className="card-description">Generate 5-day notices for overdue tenants</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Sorted by payment cadence: Weekly (1) → Bi-weekly (2) → Monthly (3)
                  </p>
                </div>
              </div>
            </div>
            <div className="card-content">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Tenant</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Property</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">First Late Month</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Last Due Date</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Late Periods</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Billed</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Allocated (Rent+Late)</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Balance Due</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLateTenants.map((tenant) => {
                      const balanceDue = Number(tenant.balance_due) || 0
                      const billedTotal = Number(tenant.billed_total) || 0
                      const allocatedRent = Number(tenant.alloc_rent) || 0
                      const allocatedLate = Number(tenant.alloc_late) || 0
                      const allocatedTotal = allocatedRent + allocatedLate
                      const latePeriods = tenant.late_periods || 0
                      const firstLateMonth = tenant.first_late_month || 'N/A'
                      const lastDueDate = tenant.last_due_date || 'N/A'
                      
                      return (
                        <tr key={tenant.tenant_id} className="border-b border-gray-100 hover:bg-gray-50">
                          <td className="py-4 px-4">
                            <div>
                              <p className="font-medium text-gray-900">
                                {tenant.tenant?.first_name} {tenant.tenant?.last_name}
                              </p>
                              <p className="text-sm text-gray-500">{tenant.tenant?.phone}</p>
                            </div>
                          </td>
                          <td className="py-4 px-4">
                            <span className="text-gray-900">{tenant.property?.name || 'No property'}</span>
                          </td>
                          <td className="py-4 px-4">
                            <span className="text-sm text-gray-600">{firstLateMonth}</span>
                          </td>
                          <td className="py-4 px-4">
                            <span className="text-sm text-gray-600">{lastDueDate}</span>
                          </td>
                          <td className="py-4 px-4 font-medium text-gray-900">
                            {latePeriods}
                          </td>
                          <td className="py-4 px-4 font-medium text-gray-900">
                            ${billedTotal.toLocaleString()}
                          </td>
                          <td className="py-4 px-4 font-medium text-gray-900">
                            ${allocatedTotal.toLocaleString()}
                          </td>
                          <td className="py-4 px-4 font-medium text-red-600">
                            ${balanceDue.toLocaleString()}
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex space-x-2">
                              {tenant.lease_id && (
                                <button
                                  onClick={() => router.push(`/leases/${tenant.lease_id}/arrears`)}
                                  className="bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700 flex items-center"
                                >
                                  <Calendar className="w-4 h-4 mr-2" />
                                  View Periods
                                </button>
                              )}
                              <button
                                onClick={() => generateNotice(tenant)}
                                className="bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700 flex items-center"
                              >
                                <FileText className="w-4 h-4 mr-2" />
                                Generate Notice
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Notice Modal */}
      {showNotice && selectedTenant && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center">
                <FileText className="w-6 h-6 text-primary-600 mr-3" />
                <h2 className="text-2xl font-bold text-gray-900">
                  5-Day Notice to Vacate or Pay Rent
                </h2>
              </div>
              <div className="flex space-x-2">
                <button
                  onClick={printNotice}
                  className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 flex items-center"
                >
                  <Printer className="w-4 h-4 mr-2" />
                  Print
                </button>
                <button
                  onClick={() => setShowNotice(false)}
                  className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 flex items-center"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="p-6">
              <LateTenantNotice tenant={selectedTenant} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
} 