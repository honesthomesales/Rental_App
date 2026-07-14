'use client'

import { useState, useEffect } from 'react'
import { Plus, Edit, Trash2, Eye, Search, Filter } from 'lucide-react'
import toast from 'react-hot-toast'
import { TenantsService, LeasesService } from '@rental-app/api'
import { fetchActiveLeases } from '../../lib/db/leases'
import { LeaseModal } from '@/components/LeaseModal'
import { ConfirmDialog } from '@/components/ConfirmDialog'

interface RentPeriod {
  id: string
  period_due_date: string
  rent_amount: number
  status: 'unpaid' | 'partial' | 'paid' | 'overdue'
  amount_paid: number
  late_fee_applied: number
  late_fee_waived: number
}

interface Lease {
  id: string
  status: string | null
  rent: string | null
  rent_cadence: string | null
  rent_due_day: number | null
  lease_start_date: string | null
  lease_end_date: string | null
  tenant: {
    id: string
    full_name: string | null
    first_name: string | null
    last_name: string | null
    email: string | null
    phone: string | null
  } | null
  property: {
    id: string
    name: string | null
    address: string | null
    address_line1: string | null
    city: string | null
    state: string | null
    zip_code: string | null
    postal_code: string | null
    unit: string | null
  } | null
  payment_calculation?: {
    totalLateFees: number
    totalOutstanding: number
    totalDue: number
    latePeriods: number
    payPeriods: Array<{
      expectedDate: Date
      isLate: boolean
      daysLate: number
      lateFees: number
      totalPaid: number
      outstanding: number
    }>
  }
}

export default function LeasesPage() {
  const [leases, setLeases] = useState<Lease[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showModal, setShowModal] = useState(false)
  const [editingLease, setEditingLease] = useState<any | null>(null)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deletingLease, setDeletingLease] = useState<Lease | null>(null)

  useEffect(() => {
    loadLeases()
  }, [])

  const loadLeases = async () => {
    try {
      setLoading(true)
      
      console.time('loadLeases');

      // Use the new fetchActiveLeases function
      const leases = await fetchActiveLeases();

      if (!leases || leases.length === 0) {
        console.log('No leases found');
        setLeases([]);
        return;
      }

      console.timeEnd('loadLeases');
      
      console.log('Leases data:', leases)
      
      // Convert to the expected format
      const formattedLeases = leases.map(lease => ({
        ...lease,
        rent_periods: [],
        payment_summary: {
          totalDue: 0,
          totalPaid: 0,
          outstandingBalance: 0,
          overduePeriods: 0,
          unpaidPeriods: 0,
          overdueAmount: 0
        }
      }))
      
      console.log('Formatted leases:', formattedLeases)
      setLeases(formattedLeases)
      
    } catch (error) {
      console.error('Error loading leases:', error)
      toast.error('Error loading leases')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateLease = () => {
    setEditingLease(null)
    setShowModal(true)
  }

  const handleEditLease = (lease: Lease) => {
    // Convert LeaseRow to LeaseModal format
    const modalLease = {
      id: lease.id,
      tenant_id: lease.tenant?.id || '',
      property_id: lease.property?.id || '',
      lease_start_date: lease.lease_start_date || '',
      lease_end_date: lease.lease_end_date || '',
      rent: Number(lease.rent) || 0,
      rent_cadence: lease.rent_cadence || 'monthly',
      rent_due_day: lease.rent_due_day || 1,
      move_in_fee: 0, // Default value
      late_fee_amount: 0, // Default value
      status: lease.status || 'active',
      notes: '',
      created_at: '',
      updated_at: ''
    }
    setEditingLease(modalLease)
    setShowModal(true)
  }

  const handleDeleteLease = (lease: Lease) => {
    setDeletingLease(lease)
    setShowDeleteDialog(true)
  }

  const confirmDelete = async () => {
    if (!deletingLease) return

    try {
      const response = await LeasesService.delete(deletingLease.id)
      
      if (response.success) {
        toast.success('Lease deleted successfully')
        loadLeases() // Reload the list
      } else {
        console.error('Delete error:', response.error)
        toast.error('Failed to delete lease')
      }
    } catch (error) {
      console.error('Error deleting lease:', error)
      toast.error('Error deleting lease')
    } finally {
      setShowDeleteDialog(false)
      setDeletingLease(null)
    }
  }

  const handleModalClose = () => {
    setShowModal(false)
    setEditingLease(null)
  }

  const handleModalSave = async () => {
    await loadLeases()
    handleModalClose()
  }

  const filteredLeases = leases.filter(lease => {
    const matchesSearch = 
      lease.tenant?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lease.property?.address_line1?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lease.property?.city?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus = statusFilter === 'all' || lease.status === statusFilter

    return matchesSearch && matchesStatus
  })

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800'
      case 'expired':
        return 'bg-red-100 text-red-800'
      case 'pending':
        return 'bg-yellow-100 text-yellow-800'
      case 'terminated':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active':
        return 'Active'
      case 'expired':
        return 'Expired'
      case 'pending':
        return 'Pending'
      case 'terminated':
        return 'Terminated'
      default:
        return status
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

  const getRentPeriodStatusColor = (status: string) => {
    switch (status) {
      case 'paid':
        return 'bg-green-100 text-green-800'
      case 'partial':
        return 'bg-yellow-100 text-yellow-800'
      case 'unpaid':
        return 'bg-red-100 text-red-800'
      case 'overdue':
        return 'bg-red-200 text-red-900'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getRentPeriodStatusLabel = (status: string) => {
    switch (status) {
      case 'paid':
        return 'Paid'
      case 'partial':
        return 'Partial'
      case 'unpaid':
        return 'Unpaid'
      case 'overdue':
        return 'Overdue'
      default:
        return status
    }
  }

  const calculateAmountDue = (period: RentPeriod) => {
    const totalDue = period.rent_amount + period.late_fee_applied - period.late_fee_waived
    const amountDue = totalDue - period.amount_paid
    return Math.max(0, amountDue)
  }

  const calculateLeaseAmountDue = (lease: Lease) => {
    // Simplified: return 0 for now since rent_periods not available in current type
    return 0
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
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
              <h1 className="text-3xl font-bold text-gray-900">Leases</h1>
              <p className="text-gray-600">Manage rental leases and agreements</p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-sm text-gray-600">Total Leases</p>
                <p className="text-2xl font-bold text-primary-600">{leases.length}</p>
              </div>
              <button
                onClick={handleCreateLease}
                className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 flex items-center space-x-2"
              >
                <Plus className="h-5 w-5" />
                <span>New Lease</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Filters */}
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
            <div className="flex items-center space-x-2">
              <Filter className="h-5 w-5 text-gray-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="expired">Expired</option>
                <option value="terminated">Terminated</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {filteredLeases.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-400 mb-4">
              <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No leases found</h3>
            <p className="text-gray-500 mb-4">
              {searchTerm || statusFilter !== 'all' 
                ? 'Try adjusting your search or filter criteria.'
                : 'Get started by creating your first lease agreement.'
              }
            </p>
            {!searchTerm && statusFilter === 'all' && (
              <button
                onClick={handleCreateLease}
                className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700"
              >
                Create First Lease
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white shadow-sm rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                      Tenant
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                      Property
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                      Lease Period
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                      Rent Periods
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                      Amount Due
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/6">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-20">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredLeases.map((lease) => {
                    const totalAmountDue = calculateLeaseAmountDue(lease)
                    const hasUnpaidPeriods = false
                    const recentPeriods: any[] = []
                    
                    return (
                      <tr key={lease.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              {lease.tenant?.full_name ?? 'No tenant assigned'}
                            </div>
                            {lease.tenant?.email && (
                              <div className="text-sm text-gray-500">{lease.tenant.email}</div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              {lease.property ? `${lease.property.address_line1}${lease.property.unit ? ' ' + lease.property.unit : ''}` : 'No property assigned'}
                            </div>
                            <div className="text-sm text-gray-500">
                              {lease.property ? `${lease.property.city}, ${lease.property.state} ${lease.property.postal_code}` : ''}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-900">
                            {lease.lease_start_date ? formatDate(lease.lease_start_date) : 'N/A'}
                          </div>
                          <div className="text-sm text-gray-500">
                            to {lease.lease_end_date ? formatDate(lease.lease_end_date) : 'N/A'}
                          </div>
                          <div className="text-sm text-gray-500">
                            {formatCurrency(Number(lease.rent) || 0)}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="space-y-1">
                            {recentPeriods.length > 0 ? (
                              recentPeriods.map((period, index) => (
                                <div key={index} className="flex items-center justify-between text-xs">
                                  <span className="text-gray-600">
                                    {formatDate(period.period_due_date)}
                                  </span>
                                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                    (period.rent_amount + period.late_fee_applied - period.late_fee_waived - period.amount_paid) > 0 
                                      ? 'bg-red-100 text-red-800' 
                                      : 'bg-green-100 text-green-800'
                                  }`}>
                                    {(period.rent_amount + period.late_fee_applied - period.late_fee_waived - period.amount_paid) > 0 ? 'Unpaid' : 'Paid'}
                                  </span>
                                </div>
                              ))
                            ) : (
                              <span className="text-gray-400 text-xs">No periods</span>
                            )}
                            {lease.payment_calculation?.payPeriods && lease.payment_calculation.payPeriods.length > 3 && (
                              <div className="text-xs text-gray-400">
                                +{lease.payment_calculation.payPeriods.length - 3} more
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900">
                            {formatCurrency(totalAmountDue)}
                          </div>
                          <div className="text-xs text-gray-500">
                            0 unpaid, 0 overdue
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            hasUnpaidPeriods ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                          }`}>
                            {hasUnpaidPeriods ? 'Outstanding' : 'Current'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm font-medium">
                          <div className="flex items-center space-x-1">
                            <button
                              onClick={() => handleEditLease(lease)}
                              className="text-primary-600 hover:text-primary-900 p-1 rounded hover:bg-gray-100"
                              title="Edit lease"
                            >
                              <Edit className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteLease(lease)}
                              className="text-red-600 hover:text-red-900 p-1 rounded hover:bg-gray-100"
                              title="Delete lease"
                            >
                              <Trash2 className="h-4 w-4" />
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
        )}
      </div>

      {/* Lease Modal */}
      {showModal && (
        <LeaseModal
          lease={editingLease}
          onClose={handleModalClose}
          onSave={handleModalSave}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        onConfirm={confirmDelete}
        title="Delete Lease"
        message={`Are you sure you want to delete the lease for ${deletingLease?.tenant?.full_name ?? 'Unknown Tenant'}? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        confirmVariant="danger"
      />
    </div>
  )
} 