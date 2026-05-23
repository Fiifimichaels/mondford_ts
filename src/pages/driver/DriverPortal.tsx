import { useEffect, useState, useRef } from 'react'
import { useNavigate, useLocation, Outlet, Link } from 'react-router-dom'
import { auth } from '../../firebase'
import { signOut, onAuthStateChanged, updatePassword } from 'firebase/auth'
import {
  getDriverByEmail, getDriverByPhone, getDriverByUid,
  getEmployeesByOrg, getHireServiceById, getOrganizationById,
  checkForcePasswordChange, clearForcePasswordChange, logActivity,
  type EmployeeData, type OrganizationData,
  type HireServiceData, type RouteData,
} from '../../services/firestore'
import { db } from '../../firebase'
import { doc, getDoc } from 'firebase/firestore'
import DriverSidebar from '../../components/driver/DriverSidebar'
import { useIdleTimeout } from '../../hooks/useIdleTimeout'

type Tab = 'dashboard' | 'employees' | 'qrcode' | 'board' | 'vehicle' | 'profile'

export type DriverPortalContext = {
  driver: any
  setDriver: React.Dispatch<React.SetStateAction<any>>
  org: (OrganizationData & { id: string }) | null
  bus: (HireServiceData & { id: string }) | null
  route: (RouteData & { id: string }) | null
  employees: (EmployeeData & { id: string })[]
  employeeMap: Map<string, EmployeeData & { id: string }>
  authUser: unknown
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  handleLogout: () => void
  today: string
}

const tabLabels: Record<string, string> = {
  dashboard: 'Dashboard',
  employees: 'Employees',
  qrcode: 'QR Code',
  board: 'Boarding Manifest',
  vehicle: 'Vehicle',
  profile: 'Profile',
}

function DriverPortal({ user: propUser }: { user?: unknown }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [authUser, setAuthUser] = useState<unknown>(propUser || null)
  const [authResolved, setAuthResolved] = useState(!!propUser)
  const [driver, setDriver] = useState<any>(null)
  const [org, setOrg] = useState<(OrganizationData & { id: string }) | null>(null)
  const [bus, setBus] = useState<HireServiceData & { id: string } | null>(null)
  const [route, setRoute] = useState<RouteData & { id: string } | null>(null)
  const [employees, setEmployees] = useState<(EmployeeData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)')
    if (mq.matches) setSidebarOpen(false)
    const handler = (e: MediaQueryListEvent) => setSidebarOpen(!e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const [forcePasswordChange, setForcePasswordChange] = useState(false)
  const [forceNewPw, setForceNewPw] = useState('')
  const [forceConfirmPw, setForceConfirmPw] = useState('')
  const [forcePwError, setForcePwError] = useState('')
  const [forceUpdating, setForceUpdating] = useState(false)

  const employeeMap = new Map(employees.map(e => [e.id!, e]))

  useEffect(() => {
    if (propUser) { setAuthUser(propUser); setAuthResolved(true); return }
    const unsub = onAuthStateChanged(auth, u => {
      setAuthUser(u || null)
      setAuthResolved(true)
    })
    return unsub
  }, [propUser])

  useEffect(() => {
    if (!authResolved) return
    if (!authUser) { setLoading(false); return }

    ;(async () => {
      try {
        const u = authUser as any
        let d = await getDriverByUid(u.uid)
        if (!d && u.email) d = await getDriverByEmail(u.email)
        if (!d && u.phone) d = await getDriverByPhone(u.phone)
        const needsChange = await checkForcePasswordChange(u.uid)

        if (!d) { setLoading(false); return }
        setDriver(d)
        setForcePasswordChange(needsChange)

        if (d.orgId) {
          const o = await getOrganizationById(d.orgId)
          setOrg(o)
          const emps = await getEmployeesByOrg(d.orgId)
          setEmployees(emps)
        }

        if (d.routeId) {
          const rSnap = await getDoc(doc(db, 'routes', d.routeId))
          if (rSnap.exists()) {
            setRoute({ id: rSnap.id, ...rSnap.data() } as any)
          }
        }
        if (d.assignedBus) {
          const b = await getHireServiceById(d.assignedBus)
          if (b) setBus(b)
        }
      } catch {} finally { setLoading(false) }
    })()
  }, [authResolved, authUser])

  useEffect(() => {
    if (authResolved && !loading && !driver && authUser) {
      signOut(auth)
      navigate('/driver')
    }
  }, [authResolved, loading, driver, authUser, navigate])

  const handleForceUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (forceNewPw !== forceConfirmPw) { setForcePwError('Passwords do not match'); return }
    if (forceNewPw.length < 6) { setForcePwError('Password must be at least 6 characters'); return }
    setForceUpdating(true)
    setForcePwError('')
    try {
      await updatePassword(authUser as never, forceNewPw)
      await clearForcePasswordChange((authUser as any).uid)
      setForcePasswordChange(false)
    } catch (err: any) {
      setForcePwError(err.message || 'Failed to update password')
    } finally { setForceUpdating(false) }
  }

  const handleLogout = async () => {
    const email = auth.currentUser?.email || 'unknown'
    await logActivity({ userName: email.split('@')[0], userEmail: email, action: 'Logout', details: 'Driver portal logout' }).catch(() => {})
    await signOut(auth)
    navigate('/driver')
  }

  useIdleTimeout(handleLogout, 14400000)

  const today = new Date().toISOString().split('T')[0]

  const activeTab = (location.pathname.split('/').pop() || 'dashboard') as Tab

  const tabs: { key: Tab; label: string }[] = [
    { key: 'dashboard', label: 'Dashboard' },
    ...(driver?.orgId ? [
      { key: 'employees' as Tab, label: 'Employees' },
      { key: 'qrcode' as Tab, label: 'QR Code' },
      { key: 'board' as Tab, label: 'Board' },
    ] : []),
    { key: 'vehicle', label: 'Vehicle' },
    { key: 'profile', label: 'Profile' },
  ]

  if (loading || !authResolved) return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#f8fafc',
    }}>
      <div style={{ textAlign: 'center' }}>
        <div className="spinner" />
        <p style={{ marginTop: 16, color: '#6b7280' }}>Loading portal...</p>
      </div>
    </div>
  )

  if (!authUser) return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#f8fafc', padding: 24,
    }}>
      <div style={{ textAlign: 'center', maxWidth: 400 }}>
        <div style={{ width: 64, height: 64, background: '#fee2e2', color: '#dc2626', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="32" height="32">
            <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <h2>Access Required</h2>
        <p style={{ color: '#6b7280', marginBottom: 20 }}>Please login to access the driver portal.</p>
        <button onClick={() => navigate('/driver')} className="admin-btn admin-btn-primary">
          Login
        </button>
      </div>
    </div>
  )

  if (forcePasswordChange) {
    return (
      <div style={{ background: '#f8fafc', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div style={{
          background: '#fff', borderRadius: 16, padding: 32, maxWidth: 400, width: '100%',
          boxShadow: '0 4px 24px rgba(0,0,0,.08)',
        }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ width: 64, height: 64, background: '#dcfce7', color: '#16a34a', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="32" height="32"><path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
            </div>
            <h2>Security Update</h2>
            <p style={{ color: '#64748b', fontSize: '.875rem' }}>Please update your password before continuing.</p>
          </div>
          {forcePwError && <div className="admin-error-message" style={{ marginBottom: 16 }}>{forcePwError}</div>}
          <form onSubmit={handleForceUpdatePassword}>
            <div className="admin-form-group"><label>New Password</label><input type="password" required className="admin-input" value={forceNewPw} onChange={e => setForceNewPw(e.target.value)} /></div>
            <div className="admin-form-group"><label>Confirm Password</label><input type="password" required className="admin-input" value={forceConfirmPw} onChange={e => setForceConfirmPw(e.target.value)} /></div>
            <button type="submit" className="admin-btn admin-btn-primary" style={{ width: '100%', padding: 12 }} disabled={forceUpdating}>{forceUpdating ? 'Updating...' : 'Update & Continue'}</button>
            <button type="button" onClick={handleLogout} className="admin-btn admin-btn-secondary" style={{ width: '100%', marginTop: 12 }}>Sign Out</button>
          </form>
        </div>
      </div>
    )
  }

  if (!driver) return null

  const context: DriverPortalContext = {
    driver,
    setDriver,
    org,
    bus,
    route,
    employees,
    employeeMap,
    authUser,
    sidebarOpen,
    setSidebarOpen,
    handleLogout,
    today,
  }

  return (
    <div className="admin-shell driver-portal">
      <DriverSidebar
        tabs={tabs}
        driverName={driver.fullName}
        onSignOut={handleLogout}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => { if (window.innerWidth < 900) setSidebarOpen(false) }}
      />

      {sidebarOpen && <div className="admin-sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      <div className="admin-main-area">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button className={`admin-toggle-btn ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(o => !o)}
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}>
              <span className="menu-icon">
                <span className="menu-line menu-line-1" />
                <span className="menu-line menu-line-2" />
                <span className="menu-line menu-line-3" />
              </span>
            </button>
            <div className="admin-topbar-divider" />
            <h2 className="admin-topbar-title">
              {tabLabels[activeTab] || 'Dashboard'}
            </h2>
          </div>

          <div className="admin-topbar-right">
            <div className="admin-topbar-divider" />
            <div className="admin-header-profile" ref={dropdownRef}>
              <button
                className="admin-profile-btn"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                aria-expanded={dropdownOpen}
              >
                <div className="admin-profile-avatar">
                  {driver.fullName?.charAt(0)?.toUpperCase() || 'D'}
                </div>
                <div className="admin-profile-info">
                  <span className="admin-profile-name">{driver.fullName}</span>
                  <span className="admin-profile-role">Driver</span>
                </div>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`admin-profile-chevron ${dropdownOpen ? 'open' : ''}`}>
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>

              {dropdownOpen && (
                <div className="admin-dropdown-menu">
                  <div className="admin-dropdown-header">
                    <span className="admin-dropdown-email">{driver.email || driver.phone}</span>
                  </div>
                  <div className="admin-dropdown-divider" />
                  <Link to="/driver/portal/profile" className="admin-dropdown-item" onClick={() => setDropdownOpen(false)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    My Profile
                  </Link>
                  <div className="admin-dropdown-divider" />
                  <button onClick={handleLogout} className="admin-dropdown-item logout-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="admin-content">
          <Outlet context={context} />
        </main>
      </div>
    </div>
  )
}

export default DriverPortal