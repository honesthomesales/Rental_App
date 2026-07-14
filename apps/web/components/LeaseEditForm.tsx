'use client'

import { useState, useEffect } from 'react'
import { Calendar, DollarSign, Clock, FileText, Save, X } from 'lucide-react'
import toast from 'react-hot-toast'

interface LeaseEditFormProps {
  lease: {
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
  }
  onSave: (updatedLease: any) => void
  onCancel: () => void
  loading?: boolean
}

export function LeaseEditForm({ lease, onSave, onCancel, loading = false }: LeaseEditFormProps) {
  const [formData, setFormData] = useState({
    rent: lease.rent || 0,
    rent_cadence: lease.rent_cadence || 'monthly',
    rent_due_day: lease.rent_due_day || 1,
    lease_start_date: lease.lease_start_date || '',
    lease_end_date: lease.lease_end_date || '',
    status: lease.status || 'active',
    notes: lease.notes || '',
    period_anchor_date: lease.period_anchor_date || '',
    due_weekday: lease.due_weekday || 0
  })

  const [errors, setErrors] = useState<Record<string, string>>({})

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (formData.rent <= 0) {
      newErrors.rent = 'Rent must be greater than 0'
    }

    if (formData.rent_due_day < 1 || formData.rent_due_day > 31) {
      newErrors.rent_due_day = 'Rent due day must be between 1 and 31'
    }

    if (formData.due_weekday < 0 || formData.due_weekday > 6) {
      newErrors.due_weekday = 'Due weekday must be between 0 and 6'
    }

    if (!formData.lease_start_date) {
      newErrors.lease_start_date = 'Lease start date is required'
    }

    if (!formData.lease_end_date) {
      newErrors.lease_end_date = 'Lease end date is required'
    }

    if (formData.lease_start_date && formData.lease_end_date) {
      const startDate = new Date(formData.lease_start_date)
      const endDate = new Date(formData.lease_end_date)
      if (startDate >= endDate) {
        newErrors.lease_end_date = 'Lease end date must be after start date'
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      toast.error('Please fix the errors below')
      return
    }

    onSave(formData)
  }

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  const getWeekdayName = (day: number) => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    return days[day]
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center">
            <FileText className="w-6 h-6 text-blue-600 mr-3" />
            <h2 className="text-2xl font-bold text-gray-900">Edit Lease</h2>
          </div>
          <button
            onClick={onCancel}
            className="text-gray-400 hover:text-gray-600"
            disabled={loading}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Rent Amount */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <DollarSign className="w-4 h-4 inline mr-1" />
                Rent Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.rent}
                onChange={(e) => handleChange('rent', parseFloat(e.target.value) || 0)}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.rent ? 'border-red-500' : 'border-gray-300'
                }`}
                disabled={loading}
              />
              {errors.rent && <p className="text-red-500 text-sm mt-1">{errors.rent}</p>}
            </div>

            {/* Rent Cadence */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Clock className="w-4 h-4 inline mr-1" />
                Rent Cadence
              </label>
              <select
                value={formData.rent_cadence}
                onChange={(e) => handleChange('rent_cadence', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="bi-weekly">Bi-weekly</option>
              </select>
            </div>

            {/* Rent Due Day */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Rent Due Day (1-31)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={formData.rent_due_day}
                onChange={(e) => handleChange('rent_due_day', parseInt(e.target.value) || 1)}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.rent_due_day ? 'border-red-500' : 'border-gray-300'
                }`}
                disabled={loading}
              />
              {errors.rent_due_day && <p className="text-red-500 text-sm mt-1">{errors.rent_due_day}</p>}
            </div>

            {/* Due Weekday */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Due Weekday (0-6)
              </label>
              <select
                value={formData.due_weekday}
                onChange={(e) => handleChange('due_weekday', parseInt(e.target.value))}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.due_weekday ? 'border-red-500' : 'border-gray-300'
                }`}
                disabled={loading}
              >
                {[0, 1, 2, 3, 4, 5, 6].map(day => (
                  <option key={day} value={day}>
                    {getWeekdayName(day)}
                  </option>
                ))}
              </select>
              {errors.due_weekday && <p className="text-red-500 text-sm mt-1">{errors.due_weekday}</p>}
            </div>

            {/* Lease Start Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Calendar className="w-4 h-4 inline mr-1" />
                Lease Start Date
              </label>
              <input
                type="date"
                value={formData.lease_start_date}
                onChange={(e) => handleChange('lease_start_date', e.target.value)}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.lease_start_date ? 'border-red-500' : 'border-gray-300'
                }`}
                disabled={loading}
              />
              {errors.lease_start_date && <p className="text-red-500 text-sm mt-1">{errors.lease_start_date}</p>}
            </div>

            {/* Lease End Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Calendar className="w-4 h-4 inline mr-1" />
                Lease End Date
              </label>
              <input
                type="date"
                value={formData.lease_end_date}
                onChange={(e) => handleChange('lease_end_date', e.target.value)}
                className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.lease_end_date ? 'border-red-500' : 'border-gray-300'
                }`}
                disabled={loading}
              />
              {errors.lease_end_date && <p className="text-red-500 text-sm mt-1">{errors.lease_end_date}</p>}
            </div>

            {/* Period Anchor Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Period Anchor Date (Optional)
              </label>
              <input
                type="date"
                value={formData.period_anchor_date}
                onChange={(e) => handleChange('period_anchor_date', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              />
            </div>

            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => handleChange('status', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              >
                <option value="active">Active</option>
                <option value="terminated">Terminated</option>
                <option value="expired">Expired</option>
              </select>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Notes
            </label>
            <textarea
              value={formData.notes}
              onChange={(e) => handleChange('notes', e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
              placeholder="Additional notes about the lease..."
            />
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 flex items-center"
              disabled={loading}
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
