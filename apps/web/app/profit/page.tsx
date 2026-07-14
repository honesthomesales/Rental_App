'use client'

import { useState, useEffect } from 'react'
import { format, startOfMonth, endOfMonth, subMonths, addMonths } from 'date-fns'
import { Calendar, DollarSign, TrendingUp, PieChart, Plus, Minus, ChevronLeft, ChevronRight, Edit, Trash2 } from 'lucide-react'
import RentCollectedGauge from '../../components/RentCollectedGauge'
import { TenantsService, PropertiesService, PaymentsService } from '@rental-app/api'
import type { Tenant, Property } from '@rental-app/api'
// Removed period-related imports - using simplified calculations
import toast from 'react-hot-toast'

interface ProfitData {
  potentialIncome: number
  expectedIncome: number
  collectedIncome: number
  insurance: number
  taxes: number
  totalPayments: number
  repairs: number
  miscIncome: number
  otherExpenses: number
  expectedProfit: number
  netProfit: number
  expectedRentIncome: number
  collectedRentIncome: number
}

export default function ProfitPage() {
  const [profitData, setProfitData] = useState<ProfitData>({
    potentialIncome: 0,
    expectedIncome: 0,
    collectedIncome: 0,
    insurance: 0,
    taxes: 0,
    totalPayments: 0,
    repairs: 0,
    miscIncome: 0,
    otherExpenses: 0,
    expectedProfit: 0,
    netProfit: 0,
    expectedRentIncome: 0,
    collectedRentIncome: 0
  })
  
  const [dateRange, setDateRange] = useState(() => {
    const now = new Date()
    const start = startOfMonth(now)
    const end = endOfMonth(now)
    
    return {
      start: format(start, 'yyyy-MM-dd'),
      end: format(end, 'yyyy-MM-dd')
    }
  })

  // Function to find the most recent month with data
  const findMostRecentMonthWithData = async () => {
    try {
      const response = await PaymentsService.getAll()
      if (response.success && response.data && response.data.length > 0) {
        const sortedPayments = response.data.sort((a: any, b: any) => 
          new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime()
        )
        const mostRecentPayment = sortedPayments[0]
        const mostRecentDate = new Date(mostRecentPayment.payment_date)
        
        return {
          year: mostRecentDate.getFullYear(),
          month: mostRecentDate.getMonth()
        }
      }
    } catch (error) {
      // Silent error handling
    }
    
    const now = new Date()
    return {
      year: now.getFullYear(),
      month: now.getMonth()
    }
  }

  const navigateMonth = (direction: 'prev' | 'next') => {
    try {
      const currentDate = new Date(dateRange.start + 'T00:00:00')
      
      let newDate: Date
      if (direction === 'prev') {
        newDate = subMonths(currentDate, 1)
      } else {
        newDate = addMonths(currentDate, 1)
      }
      
      const newStart = startOfMonth(newDate)
      const newEnd = endOfMonth(newDate)
      
      const newDateRange = {
        start: format(newStart, 'yyyy-MM-dd'),
        end: format(newEnd, 'yyyy-MM-dd')
      }
      
      setDateRange(newDateRange)
    } catch (error) {
      // Silent error handling
    }
  }

       const [rentPayments, setRentPayments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [isInitialLoad, setIsInitialLoad] = useState(true)
  const [properties, setProperties] = useState<Property[]>([])
  const [monthlyPotentialIncome, setMonthlyPotentialIncome] = useState(0)
  const [monthsInRange, setMonthsInRange] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [existingPayment, setExistingPayment] = useState<any>(null)

  useEffect(() => {
    loadProfitData()
  }, [dateRange])

     const loadProfitData = async () => {
     try {
       setLoading(true)
       
       const [propertiesResponse, tenantsResponse, paymentsResponse, allPaymentsResponse] = await Promise.all([
         PropertiesService.getAll(),
         TenantsService.getAll(),
         PaymentsService.getByDateRange(dateRange.start, dateRange.end),
         PaymentsService.getAll()
       ])

       if (!propertiesResponse.success || !tenantsResponse.success || !paymentsResponse.success || !allPaymentsResponse.success) {
         toast.error('Failed to load data')
         return
       }

       const propertiesData = propertiesResponse.data || []
       const tenants = tenantsResponse.data || []
       const payments = paymentsResponse.data || []
       const otherEntriesData = [] // Remove dependency on RENT_other table
       const allPayments = allPaymentsResponse.data || []

       // If this is the initial load and no payments found, try to find the most recent month with data
       if (payments.length === 0 && isInitialLoad) {
         const matchingPayments = allPayments.filter((p: any) => {
           const paymentDate = p.payment_date
           const startDate = dateRange.start
           const endDate = dateRange.end
           return paymentDate >= startDate && paymentDate <= endDate
         })
         
         if (matchingPayments.length === 0) {
           const mostRecentMonth = await findMostRecentMonthWithData()
           const currentMonth = new Date(dateRange.start).getMonth()
           const currentYear = new Date(dateRange.start).getFullYear()
           
           if (mostRecentMonth.month !== currentMonth || mostRecentMonth.year !== currentYear) {
             const newStart = startOfMonth(new Date(mostRecentMonth.year, mostRecentMonth.month, 1))
             const newEnd = endOfMonth(new Date(mostRecentMonth.year, mostRecentMonth.month, 1))
             
             const newDateRange = {
               start: format(newStart, 'yyyy-MM-dd'),
               end: format(newEnd, 'yyyy-MM-dd')
             }
             
             setDateRange(newDateRange)
             return
           }
         }
       }

               // Calculate potential income for the date range (if ALL properties were occupied)
        const startDate = new Date(dateRange.start)
        const endDate = new Date(dateRange.end)
        const calculatedMonthsInRange = (endDate.getFullYear() - startDate.getFullYear()) * 12 + 
                             (endDate.getMonth() - startDate.getMonth()) + 1
        
        // Calculate potential income (sum of all property monthly rents * months in range)
        const calculatedMonthlyPotentialIncome = propertiesData.reduce((sum, property) => {
          // Simplified: use monthly rent directly (no period logic)
          const normalizedRent = property.monthly_rent || 0
          return sum + normalizedRent
        }, 0)

        // Update state for modal access
        setProperties(propertiesData)
        setRentPayments(payments)
        setMonthlyPotentialIncome(calculatedMonthlyPotentialIncome)
        setMonthsInRange(calculatedMonthsInRange)
        
        // Use monthly amounts for display (not multiplied by months in range)
        const potentialIncome = calculatedMonthlyPotentialIncome
        
        // Calculate expected income (for properties that currently have renters)
        const occupiedPropertyIds = new Set(tenants.map(tenant => tenant.property_id))
        const monthlyExpectedIncome = propertiesData
          .filter(property => occupiedPropertyIds.has(property.id))
          .reduce((sum, property) => {
            // Simplified: use monthly rent directly (no period logic)
            const normalizedRent = property.monthly_rent || 0
            return sum + normalizedRent
          }, 0)
        
        const expectedIncome = monthlyExpectedIncome

        // Calculate expected rent income (only rent payments for collection rate)
        const expectedRentIncome = monthlyExpectedIncome

        // Calculate collected income for the date range (only positive values)
        const collectedIncome = payments
          .reduce((sum: number, payment: any) => {
            const positiveAmount = Math.max(0, payment.amount || 0)
            return sum + positiveAmount
          }, 0)

        // Calculate collected rent income (only rent payments for collection rate)
        const collectedRentIncome = payments
          .filter((payment: any) => {
            const paymentType = payment.payment_type?.toLowerCase() || ''
            return paymentType === 'rent'
          })
          .reduce((sum: number, payment: any) => {
            const positiveAmount = Math.max(0, payment.amount || 0)
            return sum + positiveAmount
          }, 0)

        // Calculate total payments income/expense for the date range (all values, positive and negative)
        const totalPaymentsIncome = payments
          .reduce((sum: number, payment: any) => sum + (payment.amount || 0), 0)

              // Calculate expenses by type
        // Calculate total insurance from properties
        const insurance = propertiesData.reduce((sum, property) => {
          return sum + (property.insurance_premium || 0)
        }, 0)
        
        // Calculate total taxes from properties
        const taxes = propertiesData.reduce((sum, property) => {
          return sum + (property.property_tax || 0)
        }, 0)
        
        // Calculate total payments from properties
        const totalPayments = propertiesData.reduce((sum, property) => {
          return sum + (property.purchase_payment || 0)
        }, 0)
        
        // Calculate repairs from payments (type "Repairs" not case sensitive)
        const repairs = payments
          .filter((payment: any) => {
            const paymentType = payment.payment_type?.toLowerCase() || ''
            return paymentType === 'repairs'
          })
          .reduce((sum: number, payment: any) => {
            const amount = Math.abs(payment.amount || 0)
            return sum + amount
          }, 0)
        
        // Calculate other expenses (all negative values that are not repairs)
        const otherExpenses = payments
          .filter((payment: any) => {
            const paymentType = payment.payment_type?.toLowerCase() || ''
            const isNegative = (payment.amount || 0) < 0
            const isNotRepair = paymentType !== 'repairs'
            return isNegative && isNotRepair
          })
          .reduce((sum: number, payment: any) => {
            const amount = Math.abs(payment.amount || 0)
            return sum + amount
          }, 0)
        
        // Calculate misc income (all positive values that are not rent)
        const miscIncome = payments
          .filter((payment: any) => {
            const paymentType = payment.payment_type?.toLowerCase() || ''
            const isPositive = (payment.amount || 0) > 0
            const isNotRent = paymentType !== 'rent'
            return isPositive && isNotRent
          })
          .reduce((sum: number, payment: any) => {
            return sum + (payment.amount || 0)
          }, 0)

                     const totalExpenses = insurance + taxes + totalPayments + repairs + otherExpenses
        const expectedProfit = expectedIncome - totalExpenses
        const netProfit = totalPaymentsIncome - (insurance + taxes + totalPayments) + miscIncome

        setProfitData({
          potentialIncome,
          expectedIncome,
          collectedIncome,
          insurance,
          taxes,
          totalPayments,
          repairs,
          miscIncome,
          otherExpenses,
          expectedProfit,
          netProfit,
          expectedRentIncome,
          collectedRentIncome
        })

      } catch (error) {
        toast.error('Error loading profit data')
      } finally {
        setLoading(false)
        setIsInitialLoad(false)
      }
    }



  const getPaymentTypeColor = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'rent': return 'bg-blue-100 text-blue-800'
      case 'utilities': return 'bg-purple-100 text-purple-800'
      case 'late_fee': return 'bg-red-100 text-red-800'
      case 'deposit': return 'bg-green-100 text-green-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getPaymentTypeLabel = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'rent': return 'Rent'
      case 'utilities': return 'Utilities'
      case 'late_fee': return 'Late Fee'
      case 'deposit': return 'Deposit'
      default: return type || 'Other'
    }
  }

  const editPayment = (payment: any) => {
    // Open the payment modal for editing
    setExistingPayment(payment)
    setModalOpen(true)
  }

  const removePayment = async (id: string) => {
    try {
      // For now, just show a confirmation toast
      if (confirm('Are you sure you want to delete this payment?')) {
        toast.success('Payment deletion functionality will be implemented soon')
        // TODO: Implement actual deletion when PaymentsService.deletePayment is available
        // const response = await PaymentsService.deletePayment(id)
        // if (response.success) {
        //   toast.success('Payment deleted successfully')
        //   loadProfitData() // Reload data
        // } else {
        //   toast.error('Failed to delete payment')
        // }
      }
    } catch (error) {
      toast.error('Error deleting payment')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }

     return (
     <div key={`profit-${dateRange.start}`} className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Profit Analysis</h1>
              <p className="text-gray-600">Track income, expenses, and profitability</p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-sm text-gray-600">Net Profit</p>
                <p className={`text-2xl font-bold ${profitData.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  ${profitData.netProfit.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Date Range Picker */}
        <div className="card mb-6">
          <div className="card-content py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <Calendar className="w-5 h-5 text-primary-600" />
                                 <span className="text-lg font-semibold text-gray-900">
                   {format(new Date(dateRange.start + 'T00:00:00'), 'MMMM yyyy')}
                 </span>
              </div>
              <div className="flex items-center space-x-2">
                                 <button
                   onClick={() => navigateMonth('prev')}
                   className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                   type="button"
                 >
                   <ChevronLeft className="w-5 h-5 text-gray-600" />
                 </button>
                 <button
                   onClick={() => navigateMonth('next')}
                   className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                   type="button"
                 >
                   <ChevronRight className="w-5 h-5 text-gray-600" />
                 </button>
              </div>
            </div>
          </div>
        </div>

                 {/* Main Layout Grid */}
         <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
           {/* Fixed Expenses Section - Top Left */}
           <div className="card">
             <div className="card-header">
               <div className="flex items-center">
                 <Minus className="w-5 h-5 text-red-600 mr-2" />
                 <h2 className="card-title">Fixed Expenses</h2>
               </div>
             </div>
             <div className="card-content">
               <div className="space-y-4">
                 <div>
                   <label className="block text-sm font-medium text-gray-700 mb-2">Insurance</label>
                   <div className="p-3 bg-gray-100 rounded border text-gray-700">
                     ${profitData.insurance.toLocaleString()}
                   </div>
                 </div>
                 <div>
                   <label className="block text-sm font-medium text-gray-700 mb-2">Taxes</label>
                   <div className="p-3 bg-gray-100 rounded border text-gray-700">
                     ${profitData.taxes.toLocaleString()}
                   </div>
                 </div>
                 <div>
                   <label className="block text-sm font-medium text-gray-700 mb-2">Total Payments</label>
                   <div className="p-3 bg-gray-100 rounded border text-gray-700">
                     ${profitData.totalPayments.toLocaleString()}
                   </div>
                 </div>
               </div>
             </div>
           </div>

                       {/* One Time Expense and Income Section - Middle Left */}
            <div className="card">
              <div className="card-header">
                <div className="flex items-center">
                  <Minus className="w-5 h-5 text-red-600 mr-2" />
                  <h2 className="card-title">1 Time Expense and Income</h2>
                </div>
              </div>
             <div className="card-content">
               <div className="grid grid-cols-2 gap-4">
                 <div className="p-4 bg-yellow-50 rounded-lg">
                   <p className="text-sm text-gray-600">Repairs</p>
                   <p className="text-xl font-bold text-yellow-600">${profitData.repairs.toLocaleString()}</p>
                 </div>
                 <div className="p-4 bg-gray-50 rounded-lg">
                   <p className="text-sm text-gray-600">Other Expenses</p>
                   <p className="text-xl font-bold text-gray-600">${profitData.otherExpenses.toLocaleString()}</p>
                 </div>
                 <div className="p-4 bg-green-50 rounded-lg">
                   <p className="text-sm text-gray-600">Misc Income</p>
                   <p className="text-xl font-bold text-green-600">${profitData.miscIncome.toLocaleString()}</p>
                 </div>
                 <div className="p-4 bg-blue-50 rounded-lg">
                   <p className="text-sm text-gray-600">Rent Collected</p>
                   <p className={`text-xl font-bold ${profitData.collectedRentIncome >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                     ${profitData.collectedRentIncome.toLocaleString()}
                   </p>
                 </div>
               </div>
             </div>
           </div>

                       {/* Rent Collection Summary - Top Right */}
            <div className="card">
              <div className="card-header">
                <div className="flex items-center">
                  <DollarSign className="w-5 h-5 text-primary-600 mr-2" />
                  <h2 className="card-title">Rent Collection</h2>
                </div>
              </div>
              <div className="card-content">
                <div className="flex items-center justify-center h-48">
                  <RentCollectedGauge 
                    collected={profitData.collectedRentIncome} 
                    total={profitData.expectedRentIncome}
                    title="Rent Collected"
                  />
                </div>
                

              </div>
            </div>
         </div>

                   {/* Payments List Section - Bottom */}
          <div className="card">
            <div className="card-header">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <PieChart className="w-5 h-5 text-primary-600 mr-2" />
                  <h2 className="card-title">Payments List</h2>
                </div>
                <button
                  onClick={() => {
                    setExistingPayment({
                      property_id: '',
                      payment_date: new Date().toISOString().split('T')[0],
                      payment_type: '',
                      amount: 0,
                      notes: ''
                    })
                    setModalOpen(true)
                  }}
                  className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Payment
                </button>
              </div>
            </div>
           <div className="card-content">
             <div className="overflow-x-auto">
               <table className="w-full">
                                   <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Property</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Date</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Type</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Description</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Amount</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Actions</th>
                    </tr>
                  </thead>
                                   <tbody>
                                         {rentPayments.map((payment: any) => {
                       const property = properties.find(p => p.id === payment.property_id)
                       return (
                         <tr key={payment.id} className="border-b border-gray-100 hover:bg-gray-50">
                           <td className="py-4 px-4 text-sm text-gray-900">
                             {property?.address || 'Unknown Property'}
                           </td>
                           <td className="py-4 px-4 text-sm text-gray-900">
                             {format(new Date(payment.payment_date), 'MMM dd, yyyy')}
                           </td>
                        <td className="py-4 px-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getPaymentTypeColor(payment.payment_type)}`}>
                            {getPaymentTypeLabel(payment.payment_type)}
                          </span>
                        </td>
                                                 <td className="py-4 px-4 text-sm text-gray-900">{payment.notes || payment.payment_type}</td>
                        <td className={`py-4 px-4 font-medium ${payment.amount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          ${Math.abs(payment.amount).toLocaleString()}
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex space-x-2">
                            <button
                              onClick={() => editPayment(payment)}
                              className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded"
                              title="Edit payment"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => removePayment(payment.id)}
                              className="p-1 text-red-600 hover:text-red-800 hover:bg-red-50 rounded"
                              title="Remove payment"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                                                     </div>
                         </td>
                       </tr>
                       )
                     })}
                                         {rentPayments.length === 0 && (
                       <tr>
                         <td colSpan={6} className="py-8 text-center text-gray-500">
                           No payments found for this date range.
                         </td>
                       </tr>
                     )}
                  </tbody>
               </table>
             </div>
           </div>
         </div>
      </div>

      {/* Payment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">
              {existingPayment ? 'Edit Payment' : 'Add Payment'}
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Property</label>
                <select 
                  className="w-full p-2 border border-gray-300 rounded-md"
                  value={existingPayment?.property_id || ''}
                  onChange={(e) => setExistingPayment((prev: any) => ({ ...prev, property_id: e.target.value }))}
                >
                  <option value="">Select Property</option>
                  {properties.map(property => (
                    <option key={property.id} value={property.id}>
                      {property.address}
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Date</label>
                <input
                  type="date"
                  className="w-full p-2 border border-gray-300 rounded-md"
                  value={existingPayment?.payment_date || ''}
                  onChange={(e) => setExistingPayment((prev: any) => ({ ...prev, payment_date: e.target.value }))}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
                <select 
                  className="w-full p-2 border border-gray-300 rounded-md"
                  value={existingPayment?.payment_type || ''}
                  onChange={(e) => setExistingPayment((prev: any) => ({ ...prev, payment_type: e.target.value }))}
                >
                  <option value="">Select Type</option>
                  <option value="rent">Rent</option>
                  <option value="utilities">Utilities</option>
                  <option value="late_fee">Late Fee</option>
                  <option value="deposit">Deposit</option>
                  <option value="repairs">Repairs</option>
                  <option value="other">Other</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Amount</label>
                <input
                  type="number"
                  step="0.01"
                  className="w-full p-2 border border-gray-300 rounded-md"
                  value={existingPayment?.amount || ''}
                  onChange={(e) => setExistingPayment((prev: any) => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                <input
                  type="text"
                  className="w-full p-2 border border-gray-300 rounded-md"
                  value={existingPayment?.notes || ''}
                  onChange={(e) => setExistingPayment((prev: any) => ({ ...prev, notes: e.target.value }))}
                />
              </div>
            </div>
            
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => {
                  setModalOpen(false)
                  setExistingPayment(null)
                }}
                className="px-4 py-2 text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    if (existingPayment) {
                      if (existingPayment.id) {
                        // Update existing payment
                        const response = await PaymentsService.updatePayment(existingPayment)
                        if (response.success) {
                          toast.success('Payment updated successfully')
                          setModalOpen(false)
                          setExistingPayment(null)
                          loadProfitData() // Reload data
                        } else {
                          toast.error('Failed to update payment')
                        }
                      } else {
                        // Create new payment
                        const newPayment = {
                          ...existingPayment,
                          tenant_id: properties.find(p => p.id === existingPayment.property_id)?.id || '',
                          notes: existingPayment.notes || existingPayment.payment_type
                        }
                        const response = await PaymentsService.createPayment(newPayment)
                        if (response.success) {
                          toast.success('Payment added successfully')
                          setModalOpen(false)
                          setExistingPayment(null)
                          loadProfitData() // Reload data
                        } else {
                          toast.error('Failed to add payment')
                        }
                      }
                    }
                  } catch (error) {
                    toast.error('Error saving payment')
                  }
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                {existingPayment ? 'Update' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
} 