'use client'

import { useState, useEffect } from 'react'
import { TenantsService, PropertiesService } from '@rental-app/api'
import type { Tenant, Property } from '@rental-app/api'
import { X, Users, Home, Link, Unlink } from 'lucide-react'
import toast from 'react-hot-toast'

interface TenantLinkModalProps {
  propertyId: string
  propertyName: string
  onClose: () => void
  onSuccess: () => void
}

export function TenantLinkModal({ propertyId, propertyName, onClose, onSuccess }: TenantLinkModalProps) {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loading, setLoading] = useState(true)
  const [linking, setLinking] = useState<string | null>(null)
  const [unlinking, setUnlinking] = useState<string | null>(null)

  useEffect(() => {
    console.log('🚨🚨🚨 TENANT LINK MODAL OPENED! 🚨🚨🚨')
    console.log('🚨🚨🚨 Current time:', new Date().toISOString())
    console.log('🚨🚨🚨 Property ID:', propertyId)
    console.log('🚨🚨🚨 Property Name:', propertyName)
    loadTenants()
  }, [])

  const loadTenants = async () => {
    try {
      setLoading(true)
      const response = await TenantsService.getAll()
      
      if (response.success && response.data) {
        setTenants(response.data as any)
      } else {
        toast.error('Failed to load tenants')
      }
    } catch (error) {
      toast.error('Error loading tenants')
    } finally {
      setLoading(false)
    }
  }

  const handleLinkTenant = async (tenantId: string) => {
    try {
      setLinking(tenantId)
      const response = await TenantsService.update(tenantId, {
        property_id: propertyId
      })
      
      if (response.success) {
        toast.success('Tenant linked to property successfully!')
        onSuccess()
        loadTenants() // Reload to update the list
      } else {
        toast.error(response.error || 'Failed to link tenant')
      }
    } catch (error) {
      toast.error('Error linking tenant')
    } finally {
      setLinking(null)
    }
  }

  const handleUnlinkTenant = async (tenantId: string) => {
    try {
      setUnlinking(tenantId)
      console.log('🔍 TenantLinkModal: Starting unlink for tenant:', tenantId, 'at:', new Date().toISOString())
      
      const response = await TenantsService.unlinkTenantFromProperty(tenantId)
      console.log('🔍 TenantLinkModal: Unlink response:', response)
      
      if (response.success) {
        toast.success('Tenant unlinked from property successfully!')
        onSuccess()
        loadTenants() // Reload to update the list
      } else {
        toast.error(response.error || 'Failed to unlink tenant')
      }
    } catch (error) {
      console.error('🔍 TenantLinkModal: Unlink error:', error)
      toast.error('Error unlinking tenant')
    } finally {
      setUnlinking(null)
    }
  }

  const linkedTenants = tenants.filter(tenant => tenant.property_id === propertyId)
  const unlinkedTenants = tenants.filter(tenant => !tenant.property_id)

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-xl p-6">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
        </div>
      </div>
    )
  }

  console.log('🚨🚨🚨 RENDERING TENANT LINK MODAL! 🚨🚨🚨')
  console.log('🚨🚨🚨 Button should be LIME GREEN with RED BORDER! 🚨🚨🚨')

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              🔥🔥🔥 Link Tenants to Property 🔥🔥🔥
              <br />
              <span style={{ fontSize: '14px', color: 'red', fontWeight: 'bold' }}>
                UPDATED: {new Date().toLocaleString()}
              </span>
            </h2>
            <p className="text-gray-600 mt-1">{propertyName}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6">
          {/* Linked Tenants */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <Users className="w-5 h-5 mr-2" />
              Currently Linked Tenants ({linkedTenants.length})
            </h3>
            
            {linkedTenants.length === 0 ? (
              <div className="text-center py-8 bg-gray-50 rounded-lg">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-600">No tenants currently linked to this property</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {linkedTenants.map((tenant) => (
                  <div key={tenant.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="font-medium text-gray-900">
                          {tenant.first_name} {tenant.last_name}
                        </h4>
                        {tenant.email && (
                          <p className="text-sm text-gray-600">{tenant.email}</p>
                        )}
                        {tenant.phone && (
                          <p className="text-sm text-gray-600">{tenant.phone}</p>
                        )}
                      </div>
                      <button
                        onClick={() => handleUnlinkTenant(tenant.id)}
                        disabled={unlinking === tenant.id}
                        className="bg-green-500 text-white px-4 py-2 text-lg rounded hover:bg-green-600 disabled:opacity-50 flex items-center"
                        style={{ 
                          border: '5px solid red', 
                          boxShadow: '0 0 20px red',
                          backgroundColor: 'lime',
                          color: 'black',
                          fontSize: '16px',
                          fontWeight: 'bold'
                        }}
                      >
                        {unlinking === tenant.id ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        ) : (
                          <>
                            <Unlink className="w-6 h-6 mr-2" />
                            🟢🟢🟢 CLICK TO UNLINK 🟢🟢🟢
                            <br />
                            <span style={{ fontSize: '12px', color: 'red', fontWeight: 'bold' }}>
                              TESTING: {new Date().toLocaleTimeString()}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                    {tenant.monthly_rent && (
                      <p className="text-sm text-green-600 font-medium">
                        ${tenant.monthly_rent.toLocaleString()}/month
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Available Tenants */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <Home className="w-5 h-5 mr-2" />
              Available Tenants ({unlinkedTenants.length})
            </h3>
            
            {unlinkedTenants.length === 0 ? (
              <div className="text-center py-8 bg-gray-50 rounded-lg">
                <Home className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-600">All tenants are already linked to properties</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {unlinkedTenants.map((tenant) => (
                  <div key={tenant.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="font-medium text-gray-900">
                          {tenant.first_name} {tenant.last_name}
                        </h4>
                        {tenant.email && (
                          <p className="text-sm text-gray-600">{tenant.email}</p>
                        )}
                        {tenant.phone && (
                          <p className="text-sm text-gray-600">{tenant.phone}</p>
                        )}
                      </div>
                      <button
                        onClick={() => handleLinkTenant(tenant.id)}
                        disabled={linking === tenant.id}
                        className="bg-blue-600 text-white px-3 py-1.5 text-xs rounded hover:bg-blue-700 disabled:opacity-50 flex items-center"
                      >
                        {linking === tenant.id ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        ) : (
                          <>
                            <Link className="w-4 h-4 mr-1" />
                            Link
                          </>
                        )}
                      </button>
                    </div>
                    {tenant.monthly_rent && (
                      <p className="text-sm text-green-600 font-medium">
                        ${tenant.monthly_rent.toLocaleString()}/month
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end p-6 border-t border-gray-200">
          <button
            onClick={onClose}
            className="bg-white text-gray-700 border border-gray-300 px-4 py-2 rounded hover:bg-gray-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
} 