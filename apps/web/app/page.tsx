'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, DollarSign, Home, Users, AlertTriangle, TrendingUp } from 'lucide-react'

interface DashboardStats {
  propertiesCount: number
  byType: Record<string, number>
  occupiedCount: number
  paymentsThisMonth: number
  paymentsLast30: number
}

// Loading component
const LoadingSpinner = () => (
  <div className="min-h-screen flex items-center justify-center">
    <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
  </div>
)

// Stats Card Component
const StatsCard = ({ icon: Icon, label, value, color, onClick }: {
  icon: any
  label: string
  value: string | number
  color: string
  onClick?: () => void
}) => (
  <div 
    className={`card ${onClick ? 'cursor-pointer hover:shadow-lg transition-shadow' : ''}`}
    onClick={onClick}
  >
    <div className="card-content">
      <div className="flex items-center">
        <div className={`p-2 ${color} rounded-lg`}>
          <Icon className="w-6 h-6 text-primary-600" />
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-gray-600">{label}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        </div>
      </div>
    </div>
  </div>
)

// Property Type Breakdown Component
const PropertyTypeBreakdown = ({ stats }: { stats: DashboardStats }) => (
  <div className="card mb-6">
    <div className="card-header">
      <h2 className="card-title">Property Type Breakdown</h2>
      <p className="card-description">Distribution of your properties by type</p>
    </div>
    <div className="card-content">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="text-center p-4 bg-blue-50 rounded-lg">
          <div className="text-2xl font-bold text-blue-600">{stats.propertiesCount}</div>
          <div className="text-sm text-gray-600">Total</div>
        </div>
        <div className="text-center p-4 bg-green-50 rounded-lg">
          <div className="text-2xl font-bold text-green-600">{stats.byType.house || 0}</div>
          <div className="text-sm text-gray-600">House</div>
        </div>
        <div className="text-center p-4 bg-purple-50 rounded-lg">
          <div className="text-2xl font-bold text-purple-600">{stats.byType.doublewide || 0}</div>
          <div className="text-sm text-gray-600">Doublewide</div>
        </div>
        <div className="text-center p-4 bg-orange-50 rounded-lg">
          <div className="text-2xl font-bold text-orange-600">{stats.byType.singlewide || 0}</div>
          <div className="text-sm text-gray-600">Singlewide</div>
        </div>
        <div className="text-center p-4 bg-red-50 rounded-lg">
          <div className="text-2xl font-bold text-red-600">{stats.byType.loan || 0}</div>
          <div className="text-sm text-gray-600">Loan</div>
        </div>
      </div>
    </div>
  </div>
)

export default function Dashboard() {
  const router = useRouter()
  const [stats, setStats] = useState<DashboardStats>({
    propertiesCount: 0,
    byType: {},
    occupiedCount: 0,
    paymentsThisMonth: 0,
    paymentsLast30: 0
  })
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted) {
      loadDashboardData()
    }
  }, [mounted])

  // Load dashboard data from server API
  const loadDashboardData = useCallback(async () => {
    let mounted = true
    try {
      setLoading(true)
      
      console.time('loadDashboardData');

      // Use the existing dashboard API endpoint
      const response = await fetch('/api/dashboard')
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const data = await response.json()
      
      console.timeEnd('loadDashboardData');
      
      if (mounted) {
        setStats(data)
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error)
      // Set default values on error
      if (mounted) {
        setStats({
          propertiesCount: 0,
          byType: {},
          occupiedCount: 0,
          paymentsThisMonth: 0,
          paymentsLast30: 0
        })
      }
    } finally {
      if (mounted) {
        setLoading(false)
      }
    }
    return () => {
      mounted = false
    }
  }, [])

  if (!mounted) {
    return <LoadingSpinner />
  }

  if (loading) {
    return <LoadingSpinner />
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-1">Welcome back! Here&apos;s an overview of your rental business.</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => router.push('/properties/new')}
            className="btn btn-primary"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Property
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatsCard
          icon={Home}
          label="Total Properties"
          value={stats.propertiesCount}
          color="bg-blue-100"
          onClick={() => router.push('/properties')}
        />
        <StatsCard
          icon={Users}
          label="Occupied Units"
          value={stats.occupiedCount}
          color="bg-green-100"
          onClick={() => router.push('/tenants')}
        />
        <StatsCard
          icon={DollarSign}
          label="This Month"
          value={`$${stats.paymentsThisMonth.toLocaleString()}`}
          color="bg-yellow-100"
          onClick={() => router.push('/payments')}
        />
        <StatsCard
          icon={TrendingUp}
          label="Last 30 Days"
          value={`$${stats.paymentsLast30.toLocaleString()}`}
          color="bg-purple-100"
          onClick={() => router.push('/profit')}
        />
      </div>

      {/* Property Type Breakdown */}
      <PropertyTypeBreakdown stats={stats} />

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="card cursor-pointer hover:shadow-lg transition-shadow" onClick={() => router.push('/properties')}>
          <div className="card-content">
            <div className="flex items-center">
              <div className="p-3 bg-blue-100 rounded-lg">
                <Home className="w-8 h-8 text-blue-600" />
              </div>
              <div className="ml-4">
                <h3 className="text-lg font-semibold text-gray-900">Properties</h3>
                <p className="card-description">Manage your rental properties and tenants</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card cursor-pointer hover:shadow-lg transition-shadow" onClick={() => router.push('/payments')}>
          <div className="card-content">
            <div className="flex items-center">
              <div className="p-3 bg-green-100 rounded-lg">
                <DollarSign className="w-8 h-8 text-green-600" />
              </div>
              <div className="ml-4">
                <h3 className="text-lg font-semibold text-gray-900">Payments</h3>
                <p className="card-description">Track rent payments and late fees</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card cursor-pointer hover:shadow-lg transition-shadow" onClick={() => router.push('/late-tenants')}>
          <div className="card-content">
            <div className="flex items-center">
              <div className="p-3 bg-red-100 rounded-lg">
                <AlertTriangle className="w-8 h-8 text-red-600" />
              </div>
              <div className="ml-4">
                <h3 className="text-lg font-semibold text-gray-900">Late Tenants</h3>
                <p className="card-description">Review overdue payments and notices</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}