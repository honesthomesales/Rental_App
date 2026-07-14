'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { Calendar, DollarSign, AlertTriangle, Edit, Trash2, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'
import { LeaseEditForm } from '@/components/LeaseEditForm'

interface LeasePeriod {
  month: string
  tenant_id: string
  property_id: string
  lease_id: string
  rent_period_id: string
  billed_rent: number
  billed_late_fees: number
  billed_total: number
  alloc_rent: number
  alloc_late: number
  balance_due: number
  due_date: string
  period_status: string
  is_late: boolean
  first_name: string
  last_name: string
  property_name: string
}

interface Lease {
  id: string
  rent: number
  rent_cadence: string
  rent_due_day: number
  lease_start_date: string
  lease_end_date: string
  status: string
  notes?: string
  period_anchor_date?: string
  due_weekday?: number
  tenant?: {
    first_name: string
    last_name: string
  }
  property?: {
    name: string
    address: string
  }
}

export default function LeaseArrearsPage() {
  const router = useRouter()
  const params = useParams()
  const leaseId = params.leaseId as string

  const [lease, setLease] = useState<Lease | null>(null)
  const [periods, setPeriods] = useState<LeasePeriod[]>([])
  const [loading, setLoading] = useState(true)
  const [showEditForm, setShowEditForm] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (leaseId) {
      loadLeaseData()
    }
  }, [leaseId])

  const loadLeaseData = async () => {
    try {
      setLoading(true)
      
      // Load lease details and periods in parallel
      const [leaseResponse, periodsResponse] = await Promise.all([
        fetch(`/api/leases/${leaseId}`).then(res => res.json()),
        fetch(`/api/arrears/leases/${leaseId}/periods`).then(res => res.json())
      ])

      if (leaseResponse.success) {
        setLease(leaseResponse.data)
      } else {
        toast.error('Failed to load lease details')
        router.push('/leases')
        return
      }

      if (periodsResponse.success) {
        setPeriods(periodsResponse.data || [])
      } else {
        console.warn('Failed to load lease periods:', periodsResponse.error)
        setPeriods([])
      }
    } catch (error) {
      console.error('Error loading lease data:', error)
      toast.error('Error loading lease data')
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = () => {
    setShowEditForm(true)
  }

  const handleSave = async (updatedData: any) => {
    try {
      setSaving(true)
      
      const response = await fetch(`/api/leases/${leaseId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updatedData)
      })

      const result = await response.json()

      if (result.success) {
        toast.success('Lease updated successfully')
        setShowEditForm(false)
        
        // Refetch data to keep pages in sync
        await Promise.all([
          loadLeaseData(),
          // Refetch late tenants data
          fetch('/api/arrears/late-tenants').then(res => res.json())
        ])
      } else {
        toast.error(result.error || 'Failed to update lease')
      }
    } catch (error) {
      console.error('Error updating lease:', error)
      toast.error('Error updating lease')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to terminate this lease? This action cannot be undone.')) {
      return
    }

    try {
      setSaving(true)
      
      const response = await fetch(`/api/leases/${leaseId}`, {
        method: 'DELETE'
      })

      const result = await response.json()

      if (result.success) {
        toast.success('Lease terminated successfully')
        
        // Refetch data to keep pages in sync
        await Promise.all([
          fetch('/api/arrears/late-tenants').then(res => res.json()),
          fetch('/api/arrears/leases/late-tenants').then(res => res.json())
        ])
        
        router.push('/leases')
      } else {
        toast.error(result.error || 'Failed to terminate lease')
      }
    } catch (error) {
      console.error('Error terminating lease:', error)
      toast.error('Error terminating lease')
    } finally {
      setSaving(false)
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString()
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!lease) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Lease Not Found</h1>
          <button
            onClick={() => router.push('/leases')}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
          >
            Back to Leases
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.back()}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back
          </button>
          
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                {lease.tenant ? `${lease.tenant.first_name} ${lease.tenant.last_name}` : 'Unknown Tenant'}
              </h1>
              <p className="text-gray-600 mt-1">
                {lease.property?.name} - {lease.property?.address}
              </p>
            </div>
            
            <div className="flex space-x-3">
              <button
                onClick={handleEdit}
                className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 flex items-center"
                disabled={saving}
              >
                <Edit className="w-4 h-4 mr-2" />
                Edit Lease
              </button>
              
              {lease.status !== 'terminated' && (
                <button
                  onClick={handleDelete}
                  className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 flex items-center"
                  disabled={saving}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Terminate Lease
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Lease Details */}
        <div className="bg-white rounded-lg shadow mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900">Lease Details</h2>
          </div>
          <div className="px-6 py-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-500">Rent Amount</label>
                <p className="mt-1 text-lg font-semibold text-gray-900">
                  {formatCurrency(lease.rent)} {lease.rent_cadence}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500">Due Day</label>
                <p className="mt-1 text-lg font-semibold text-gray-900">
                  {lease.rent_due_day} of each {lease.rent_cadence}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500">Status</label>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  lease.status === 'active' ? 'bg-green-100 text-green-800' :
                  lease.status === 'terminated' ? 'bg-red-100 text-red-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {lease.status}
                </span>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500">Start Date</label>
                <p className="mt-1 text-sm text-gray-900">{formatDate(lease.lease_start_date)}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500">End Date</label>
                <p className="mt-1 text-sm text-gray-900">{formatDate(lease.lease_end_date)}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500">Due Weekday</label>
                <p className="mt-1 text-sm text-gray-900">
                  {lease.due_weekday !== undefined ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][lease.due_weekday] : 'Not set'}
                </p>
              </div>
            </div>
            {lease.notes && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-500">Notes</label>
                <p className="mt-1 text-sm text-gray-900">{lease.notes}</p>
              </div>
            )}
          </div>
        </div>

        {/* Late Periods Table */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900 flex items-center">
              <AlertTriangle className="w-5 h-5 mr-2 text-red-500" />
              Late Periods
            </h2>
          </div>
          
          {periods.length === 0 ? (
            <div className="px-6 py-8 text-center">
              <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Late Periods</h3>
              <p className="text-gray-500">This lease has no late payment periods.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Period
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Due Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Billed Total
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Allocated Rent
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Allocated Late
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Balance Due
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {periods.map((period) => (
                    <tr key={period.rent_period_id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {period.month}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatDate(period.due_date)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(period.billed_total)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(period.alloc_rent)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(period.alloc_late)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-red-600">
                        {formatCurrency(period.balance_due)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          period.is_late ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                        }`}>
                          {period.is_late ? 'Late' : 'Current'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Edit Form Modal */}
      {showEditForm && lease && (
        <LeaseEditForm
          lease={lease}
          onSave={handleSave}
          onCancel={() => setShowEditForm(false)}
          loading={saving}
        />
      )}
    </div>
  )
}
