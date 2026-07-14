'use client'

import { useState, useEffect, useMemo, useCallback, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import { fetchPropertiesSummary, type PropertySummary } from '../../lib/db/properties'
import { Plus, Search, Trash2, Users, Home, MapPin, Link as LinkIcon, Map, List, FileText } from 'lucide-react'
import toast from 'react-hot-toast'
import { TenantLinkModal } from '@/components/TenantLinkModal'
import { PropertyInfoSheet } from '@/components/PropertyInfoSheet'
import PropertiesMap from '@/components/PropertiesMap'
import BulkGeocoder from '@/components/BulkGeocoder'
import dynamic from 'next/dynamic'

// Loading component
const LoadingSpinner = () => (
  <div className="min-h-screen flex items-center justify-center">
    <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
  </div>
)

// Property Table Row Component
const PropertyTableRow = ({ property, onDelete, onOpenTenantModal, onOpenInfoSheet, onEdit }: {
  property: PropertySummary & { effectiveStatus: string }
  onDelete: (id: string) => void
  onOpenTenantModal: (property: PropertySummary) => void
  onOpenInfoSheet: (property: PropertySummary) => void
  onEdit: (id: string) => void
}) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'rented':
        return 'bg-green-100 text-green-800'
      case 'empty':
        return 'bg-gray-100 text-gray-800'
      case 'owner_finance':
        return 'bg-blue-100 text-blue-800'
      case 'lease_purchase':
        return 'bg-purple-100 text-purple-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'rented':
        return 'Rented'
      case 'empty':
        return 'Empty'
      case 'owner_finance':
        return 'Owner Finance'
      case 'lease_purchase':
        return 'Lease Purchase'
      default:
        return status
    }
  }

  return (
    <tr 
      key={property.id} 
      className="hover:bg-gray-50 cursor-pointer group"
      onDoubleClick={() => onEdit(property.id)}
    >
      <td className="px-6 py-4">
        <div className="min-w-0">
          <div className="text-sm font-medium text-gray-900 truncate flex items-center">
            {property.name || 'Unnamed Property'}
            <span className="ml-2 text-xs text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity">
              (double-click to edit)
            </span>
          </div>
          <div className="text-sm text-gray-500 truncate">
            {property.address || property.address_line1 || 'No address'}
          </div>
        </div>
      </td>
      <td className="px-6 py-4">
        <div className="flex items-center text-sm text-gray-900">
          <MapPin className="w-4 h-4 mr-1 text-gray-400 flex-shrink-0" />
          <span className="truncate">{property.city || 'Unknown'}, {property.state || 'Unknown'}</span>
        </div>
      </td>
      <td className="px-6 py-4">
        <div className="text-sm text-gray-900">
          {property.unit ? `Unit ${property.unit}` : 'Single Unit'}
        </div>
        <div className="text-sm text-gray-500">
          Property ID: {property.id.slice(0, 8)}...
        </div>
      </td>
      <td className="px-6 py-4">
        {property.monthly_rent ? (
          <div className="text-sm font-medium text-green-600">
            ${property.monthly_rent}/month
          </div>
        ) : (
          <div className="text-sm text-gray-500">N/A</div>
        )}
      </td>
      <td className="px-6 py-4">
        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(property.effectiveStatus)}`}>
          {getStatusLabel(property.effectiveStatus)}
        </span>
      </td>
      <td className="px-6 py-4">
        {(() => {
          if (property.active_tenants && property.active_tenants.length > 0) {
            return (
              <div className="space-y-1">
                {property.active_tenants.map((tenant, index) => (
                  <div key={tenant.tenant_id} className="flex items-center text-sm text-gray-900">
                    <Users className="w-4 h-4 mr-1 text-gray-400 flex-shrink-0" />
                    <span className="truncate">
                      {tenant.full_name || 'Unknown Tenant'}
                    </span>
                  </div>
                ))}
              </div>
            )
          } else {
            return <div className="text-sm text-gray-500">No active tenants</div>
          }
        })()}
      </td>
      <td className="px-6 py-4 text-right text-sm font-medium whitespace-nowrap">
        <div className="flex items-center justify-end space-x-1">
          <button
            onClick={() => onOpenInfoSheet(property)}
            className="bg-purple-100 text-purple-700 p-1.5 rounded text-xs hover:bg-purple-200 flex items-center transition-colors"
            title="View Info"
          >
            <FileText className="w-3 h-3" />
          </button>
          <button
            onClick={() => onOpenTenantModal(property)}
            className="bg-blue-100 text-blue-700 p-1.5 rounded text-xs hover:bg-blue-200 flex items-center transition-colors"
            title="Link/Unlink Tenants"
          >
            <LinkIcon className="w-3 h-3" />
          </button>
          <button
            onClick={() => onDelete(property.id)}
            className="bg-red-100 text-red-700 p-1.5 rounded text-xs hover:bg-red-200 flex items-center transition-colors"
            title="Delete Property"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </td>
    </tr>
  )
}

function PropertiesPageContent() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [items, setItems] = useState<PropertySummary[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [showTenantModal, setShowTenantModal] = useState(false)
  const [selectedProperty, setSelectedProperty] = useState<PropertySummary | null>(null)
  const [showInfoSheet, setShowInfoSheet] = useState(false)
  const [selectedInfoProperty, setSelectedInfoProperty] = useState<PropertySummary | null>(null)
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list')

  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const rows = await fetchPropertiesSummary();
        if (!ac.signal.aborted) setItems(rows);
      } catch (e) {
        if (!ac.signal.aborted) setError('Failed to load properties');
        console.error('Properties load error:', e);
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    })();
    return () => ac.abort();
  }, []);

  // Memoize the delete handler
  const handleDelete = useCallback(async (propertyId: string) => {
    if (!confirm('Are you sure you want to delete this property?')) return

    try {
      // For now, just show a message that delete is not implemented
      toast.error('Delete functionality not implemented in this simplified version')
    } catch (error) {
      console.error('Error:', error)
      toast.error('Error deleting property')
    }
  }, [])

  // Memoize modal handlers
  const handleOpenTenantModal = useCallback((property: PropertySummary) => {
    setSelectedProperty(property)
    setShowTenantModal(true)
  }, [])

  const handleCloseTenantModal = useCallback(() => {
    setShowTenantModal(false)
    setSelectedProperty(null)
  }, [])

  const handleTenantLinkSuccess = useCallback(async () => {
    // Reload properties to update any tenant counts
    try {
      setLoading(true);
      setError(null);
      const rows = await fetchPropertiesSummary();
      setItems(rows);
    } catch (e) {
      setError('Failed to reload properties');
      console.error('Properties reload error:', e);
    } finally {
      setLoading(false);
    }
  }, [])

  const handleOpenInfoSheet = useCallback((property: PropertySummary) => {
    setSelectedInfoProperty(property)
    setShowInfoSheet(true)
  }, [])

  const handleCloseInfoSheet = useCallback(() => {
    setShowInfoSheet(false)
    setSelectedInfoProperty(null)
  }, [])

  const handleInfoSheetUpdate = useCallback(async () => {
    // Reload properties to get updated data
    try {
      setLoading(true);
      setError(null);
      const rows = await fetchPropertiesSummary();
      setItems(rows);
    } catch (e) {
      setError('Failed to reload properties');
      console.error('Properties reload error:', e);
    } finally {
      setLoading(false);
    }
  }, [])

  const handleEdit = useCallback((propertyId: string) => {
    router.push(`/properties/${propertyId}`)
  }, [router])

  // Memoize properties with status calculation
  const propertiesWithStatus = useMemo(() => {
    return items.map(property => {
      const hasTenants = property.active_tenants && property.active_tenants.length > 0;
      const effectiveStatus = hasTenants ? 'rented' : 'empty';
      
      return {
        ...property,
        effectiveStatus
      };
    });
  }, [items]);

  // Memoize filtered and sorted properties
  const filteredProperties = useMemo(() => {
    return propertiesWithStatus
      .filter(property =>
        (property.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (property.address || property.address_line1 || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (property.city || '').toLowerCase().includes(searchTerm.toLowerCase())
      )
      .sort((a, b) => {
        // Sort empty properties to the top
        if (a.effectiveStatus === 'empty' && b.effectiveStatus !== 'empty') return -1;
        if (a.effectiveStatus !== 'empty' && b.effectiveStatus === 'empty') return 1;
        
        // Then sort by name
        return (a.name || '').localeCompare(b.name || '');
      });
  }, [propertiesWithStatus, searchTerm]);

  // Memoize search handler
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value)
  }, [])

  // Memoize view mode handler
  const handleViewModeChange = useCallback((mode: 'list' | 'map') => {
    setViewMode(mode)
  }, [])

  if (loading) {
    return <LoadingSpinner />
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Error Loading Properties</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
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
              <h1 className="text-3xl font-bold text-gray-900">PROPERTIES - UPDATED</h1>
              <p className="text-gray-600">Manage your rental properties</p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-sm text-gray-600">Total Properties</p>
                <p className="text-2xl font-bold text-blue-600">{items.length}</p>
              </div>
              <button
                onClick={() => router.push('/properties/new')}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center transition-colors"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Property
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search, Filters, and View Toggle */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
          <div className="p-6">
            <div className="flex items-center justify-between space-x-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="text"
                    placeholder="Search properties..."
                    value={searchTerm}
                    onChange={handleSearchChange}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleViewModeChange('list')}
                  className={`p-2 rounded-lg border transition-colors ${
                    viewMode === 'list' 
                      ? 'bg-blue-100 border-blue-300 text-blue-700' 
                      : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleViewModeChange('map')}
                  className={`p-2 rounded-lg border transition-colors ${
                    viewMode === 'map' 
                      ? 'bg-blue-100 border-blue-300 text-blue-700' 
                      : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Map className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bulk Geocoding Tool */}
        <div className="mb-6">
          <BulkGeocoder 
            properties={items} 
            onPropertiesUpdated={handleInfoSheetUpdate}
          />
        </div>

        {/* Map View */}
        {viewMode === 'map' && (
          <div className="mb-6">
            <Suspense fallback={<div className="h-[500px] bg-gray-100 animate-pulse rounded-lg"></div>}>
              <PropertiesMap properties={filteredProperties} height="500px" />
            </Suspense>
          </div>
        )}

        {/* Properties List */}
        {filteredProperties.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="text-center py-12">
              <Home className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                {searchTerm ? 'No properties found' : 'No properties yet'}
              </h3>
              <p className="text-gray-600 mb-4">
                {searchTerm 
                  ? 'Try adjusting your search terms'
                  : 'Get started by adding your first property'
                }
              </p>
              {!searchTerm && (
                <button
                  onClick={() => router.push('/properties/new')}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center mx-auto transition-colors"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Property
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="overflow-x-auto w-full">
              <table className="w-full min-w-[1400px]">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[200px]">
                      Property
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[120px]">
                      Location
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[150px]">
                      Type & Details
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[100px]">
                      Rent
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[100px]">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[150px]">
                      Tenants
                    </th>
                    <th className="px-6 py-4 text-right text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[200px]">
                      
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  <Suspense fallback={<tr><td colSpan={7} className="px-6 py-4"><div className="h-16 bg-gray-100 animate-pulse rounded"></div></td></tr>}>
                    {filteredProperties.map((property) => (
                      <PropertyTableRow
                        key={property.id}
                        property={property}
                        onDelete={handleDelete}
                        onOpenTenantModal={handleOpenTenantModal}
                        onOpenInfoSheet={handleOpenInfoSheet}
                        onEdit={handleEdit}
                      />
                    ))}
                  </Suspense>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Tenant Link Modal */}
      {showTenantModal && selectedProperty && (
        <TenantLinkModal
          propertyId={selectedProperty.id}
          propertyName={selectedProperty.name}
          onClose={handleCloseTenantModal}
          onSuccess={handleTenantLinkSuccess}
        />
      )}

      {/* Property Information Sheet */}
      {showInfoSheet && selectedInfoProperty && (
        <PropertyInfoSheet
          property={selectedInfoProperty}
          isOpen={showInfoSheet}
          onClose={handleCloseInfoSheet}
          onUpdate={handleInfoSheetUpdate}
        />
      )}
    </div>
  )
}

// Client-side only wrapper to prevent hydration issues
const PropertiesPage = dynamic(() => Promise.resolve(PropertiesPageContent), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
    </div>
  )
})

export default PropertiesPage 