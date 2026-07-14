'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { PropertiesService } from '@rental-app/api'
import type { Property } from '@rental-app/api'
import { ArrowLeft, Edit, Trash2, Users, Home, MapPin, Calendar, DollarSign, FileText } from 'lucide-react'
import toast from 'react-hot-toast'

export default function PropertyDetailPage() {
  const router = useRouter()
  const params = useParams()
  const propertyId = params.id as string
  
  const [property, setProperty] = useState<Property | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProperty = useCallback(async () => {
    try {
      setLoading(true)
      const response = await PropertiesService.getById(propertyId)
      
      if (response.success && response.data) {
        setProperty(response.data)
      } else {
        console.error('Failed to load property:', response.error)
        toast.error('Failed to load property')
        router.push('/properties')
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Error loading property')
      router.push('/properties')
    } finally {
      setLoading(false)
    }
  }, [propertyId, router])

  useEffect(() => {
    if (propertyId) {
      loadProperty()
    }
  }, [propertyId, loadProperty])

  const handleDelete = useCallback(async () => {
    if (!confirm('Are you sure you want to delete this property?')) return

    try {
      const response = await PropertiesService.delete(propertyId)
      
      if (response.success) {
        toast.success('Property deleted successfully')
        router.push('/properties')
      } else {
        console.error('Delete error:', response.error)
        toast.error('Failed to delete property')
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error('Error deleting property')
    }
  }, [propertyId, router])

  const handleEdit = useCallback(() => {
    router.push(`/properties/${propertyId}/edit`)
  }, [propertyId, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!property) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Property Not Found</h1>
          <p className="text-gray-600 mb-4">The property you&apos;re looking for doesn&apos;t exist.</p>
          <button
            onClick={() => router.push('/properties')}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            Back to Properties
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
          <div className="flex items-center justify-between py-6">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.push('/properties')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </button>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">{property.name}</h1>
                <p className="text-gray-600">{property.address}</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={handleEdit}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center transition-colors"
              >
                <Edit className="w-4 h-4 mr-2" />
                Edit
              </button>
              <button
                onClick={handleDelete}
                className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 flex items-center transition-colors"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Property Details */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Property Details</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-sm font-medium text-gray-500">Property Type</label>
                  <p className="text-sm text-gray-900 capitalize">{property.property_type || 'N/A'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Status</label>
                  <p className="text-sm text-gray-900 capitalize">{property.status || 'N/A'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Bedrooms</label>
                  <p className="text-sm text-gray-900">{property.bedrooms || 'N/A'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Bathrooms</label>
                  <p className="text-sm text-gray-900">{property.bathrooms || 'N/A'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Square Feet</label>
                  <p className="text-sm text-gray-900">{property.square_feet ? property.square_feet.toLocaleString() : 'N/A'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Year Built</label>
                  <p className="text-sm text-gray-900">{property.year_built || 'N/A'}</p>
                </div>
              </div>
            </div>

            {/* Financial Information */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Financial Information</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-sm font-medium text-gray-500">Monthly Rent</label>
                  <p className="text-sm text-gray-900">
                    {property.monthly_rent ? `$${property.monthly_rent.toLocaleString()}` : 'N/A'}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Purchase Price</label>
                  <p className="text-sm text-gray-900">
                    {property.purchase_price ? `$${property.purchase_price.toLocaleString()}` : 'N/A'}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Current Value</label>
                  <p className="text-sm text-gray-900">
                    {property.current_value ? `$${property.current_value.toLocaleString()}` : 'N/A'}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Purchase Date</label>
                  <p className="text-sm text-gray-900">
                    {property.purchase_date ? new Date(property.purchase_date).toLocaleDateString() : 'N/A'}
                  </p>
                </div>
              </div>
            </div>

            {/* Notes */}
            {property.notes && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Notes</h2>
                <p className="text-sm text-gray-900 whitespace-pre-wrap">{property.notes}</p>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Tenants */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                <Users className="w-5 h-5 mr-2" />
                Tenants ({property.tenants?.length || 0})
              </h2>
              {property.tenants && property.tenants.length > 0 ? (
                <div className="space-y-3">
                  {property.tenants.map((tenant) => (
                    <div key={tenant.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {tenant.first_name} {tenant.last_name}
                        </p>
                        <p className="text-xs text-gray-500">{tenant.email || tenant.phone || 'No contact info'}</p>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        tenant.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                      }`}>
                        {tenant.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">No tenants assigned to this property.</p>
              )}
            </div>

            {/* Leases */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                <FileText className="w-5 h-5 mr-2" />
                Leases ({property.leases?.length || 0})
              </h2>
              {property.leases && property.leases.length > 0 ? (
                <div className="space-y-3">
                  {property.leases.map((lease) => (
                    <div key={lease.id} className="p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium text-gray-900">
                          ${lease.rent.toLocaleString()} / {lease.rent_cadence}
                        </p>
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          lease.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                        }`}>
                          {lease.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">
                        {new Date(lease.lease_start_date).toLocaleDateString()} - {new Date(lease.lease_end_date).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">No leases found for this property.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
