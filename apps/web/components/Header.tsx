'use client'

import { useState, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Menu, X, Home, Users, FileText, AlertTriangle, DollarSign, TrendingUp, FileCheck } from 'lucide-react'

// Optimized Honest Home Sales Logo Component
const HonestHomeSalesLogo = ({ className = "w-8 h-8" }: { className?: string }) => {
  return (
    <svg 
      viewBox="0 0 120 60" 
      className={className}
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Honest Home Sales Logo"
    >
      {/* House roof with three gables */}
      <path 
        d="M10 20 L30 10 L50 20 L70 10 L90 20 L110 10 L110 25 L10 25 Z" 
        fill="#dc2626" 
        stroke="#991b1b" 
        strokeWidth="1"
      />
      
      {/* Chimney */}
      <rect x="55" y="5" width="8" height="15" fill="#374151" />
      
      {/* Windows under each gable */}
      <rect x="15" y="27" width="8" height="6" fill="#374151" />
      <rect x="55" y="27" width="8" height="6" fill="#374151" />
      <rect x="95" y="27" width="8" height="6" fill="#374151" />
      
      {/* Text "Honest Home Sales" */}
      <text 
        x="60" 
        y="50" 
        textAnchor="middle" 
        fill="#374151" 
        fontSize="8" 
        fontFamily="Arial, sans-serif" 
        fontWeight="bold"
      >
        Honest Home Sales
      </text>
    </svg>
  )
}

// Navigation Link Component
const NavLink = ({ label, icon, href, onClick }: {
  label: string
  icon: React.ReactNode
  href: string
  onClick: () => void
}) => (
  <button
    className="w-full flex items-center px-6 py-4 text-gray-700 hover:bg-primary-50 hover:text-primary-700 text-base font-medium transition-colors mobile-nav-item"
    onClick={onClick}
    style={{ padding: '16px 24px', fontSize: '16px' }}
  >
    <span className="mr-3" style={{ marginRight: '12px' }}>{icon}</span>
    <span>{label}</span>
  </button>
)

export function Header() {
  const [open, setOpen] = useState(false)
  const router = useRouter()

  // Memoize navigation links to prevent unnecessary re-renders
  const navLinks = useMemo(() => [
    { label: 'Dashboard', icon: <Home className="w-5 h-5 mr-2" />, href: '/' },
    { label: 'Properties', icon: <FileText className="w-5 h-5 mr-2" />, href: '/properties' },
    { label: 'Tenants', icon: <Users className="w-5 h-5 mr-2" />, href: '/tenants' },
    { label: 'Leases', icon: <FileCheck className="w-5 h-5 mr-2" />, href: '/leases' },
    { label: 'Payments', icon: <DollarSign className="w-5 h-5 mr-2" />, href: '/payments' },
    { label: 'Late Tenants', icon: <AlertTriangle className="w-5 h-5 mr-2" />, href: '/late-tenants' },
    { label: 'Profit', icon: <TrendingUp className="w-5 h-5 mr-2" />, href: '/profit' },
  ], [])

  // Memoize handlers to prevent unnecessary re-renders
  const handleMenuToggle = useCallback(() => {
    setOpen(prev => !prev)
  }, [])

  const handleMenuClose = useCallback(() => {
    setOpen(false)
  }, [])

  const handleNavigation = useCallback((href: string) => {
    setOpen(false)
    router.push(href)
  }, [router])

  return (
    <>
      {/* Header Bar */}
      <header className="w-full bg-white shadow-sm border-b border-gray-200 flex items-center h-16 px-2 z-50 sticky top-0 mobile-header" style={{ paddingLeft: '8px', paddingRight: '8px' }}>
        <button
          className="text-gray-700 hover:text-primary-600 focus:outline-none mr-2 transition-colors"
          onClick={handleMenuToggle}
          aria-label="Open menu"
          aria-expanded={open}
          style={{ marginRight: '8px' }}
        >
          <Menu className="w-6 h-6" style={{ width: '24px', height: '24px' }} />
        </button>
        <span className="text-lg font-bold text-gray-900 mobile-title flex-1" style={{ fontSize: '18px' }}>Rental App</span>
        <div className="flex items-center">
          <HonestHomeSalesLogo className="w-8 h-8 mobile-logo" style={{ width: '32px', height: '32px' }} />
        </div>
      </header>

      {/* Sidebar Drawer */}
      <div
        className={`fixed inset-0 z-[9999] transition-all duration-300 ${open ? 'visible' : 'invisible pointer-events-none'}`}
        style={{ background: open ? 'rgba(0,0,0,0.3)' : 'transparent' }}
        onClick={handleMenuClose}
      >
        <nav
          className={`fixed top-0 left-0 h-full w-72 bg-white shadow-xl transform transition-transform duration-300 z-[10000] mobile-sidebar ${open ? 'translate-x-0' : '-translate-x-full'}`}
          onClick={e => e.stopPropagation()}
          style={{ width: '280px', maxWidth: '90vw' }}
        >
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <div className="flex items-center">
              <span className="text-lg font-bold text-gray-900">Menu</span>
            </div>
            <button
              className="text-gray-500 hover:text-primary-600 focus:outline-none transition-colors"
              onClick={handleMenuClose}
              aria-label="Close menu"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
          <ul className="py-4">
            {navLinks.map(link => (
              <li key={link.href}>
                <NavLink
                  label={link.label}
                  icon={link.icon}
                  href={link.href}
                  onClick={() => handleNavigation(link.href)}
                />
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  )
} 