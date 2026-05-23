import { useEffect, useState, useRef, useCallback } from 'react'
import { onAuthStateChanged, signOut, updatePassword, EmailAuthProvider, reauthenticateWithCredential, type User } from 'firebase/auth'
import { auth } from '../../firebase'
import { useNavigate, useLocation, Outlet, Link, Navigate } from 'react-router-dom'
import { getUserRole, checkForcePasswordChange, clearForcePasswordChange, logActivity, getAllAdminConversations, type UserRole } from '../../services/firestore'
import { useIdleTimeout } from '../../hooks/useIdleTimeout'
import logoImg from '../../assets/logo.png'

const navGroups = [
  {
    title: 'Operations',
    items: [
      { path: '/admin/dashboard', label: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', roles: ['super_admin'] },
      { path: '/admin/dashboard/bookings', label: 'Bookings', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01', roles: ['super_admin'] },
      { path: '/admin/dashboard/routes', label: 'Routes', icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7', roles: ['super_admin'] },
      { path: '/admin/dashboard/schedules', label: 'Schedules', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z', roles: ['super_admin'] },
    ]
  },
  {
    title: 'Management',
    items: [
      { path: '/admin/dashboard/organizations', label: 'Organizations', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4', roles: ['super_admin'] },
      { path: '/admin/dashboard/subplans', label: 'Subscription Plans', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z', roles: ['super_admin'] },
      { path: '/admin/dashboard/corporate-hires', label: 'Corp. Hires', icon: 'M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z', roles: ['super_admin'] },
    ]
  },
  {
    title: 'Fleet',
    items: [
      { path: '/admin/dashboard/buses', label: 'Buses', icon: 'M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4', roles: ['super_admin'] },
      { path: '/admin/dashboard/drivers', label: 'Drivers', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z', roles: ['super_admin'] },
    ]
  },
  {
    title: 'Personnel',
    items: [
      { path: '/admin/dashboard/users', label: 'Staff & Roles', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z', roles: ['super_admin'] },
      { path: '/admin/dashboard/attendance', label: 'Attendance', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', roles: ['super_admin'] },
      { path: '/admin/dashboard/leave-approvals', label: 'Leave Requests', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z', roles: ['super_admin'] },
    ]
  },
  {
    title: 'Infrastructure',
    items: [
      { path: '/admin/dashboard/cities', label: 'Cities', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', roles: ['super_admin'] },
      { path: '/admin/dashboard/terminals', label: 'Terminals', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4', roles: ['super_admin'] },
    ]
  },
  {
    title: 'Communications',
    items: [
      { path: '/admin/dashboard/sms', label: 'SMS Messaging', icon: 'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z', roles: ['super_admin'] },
      { path: '/admin/dashboard/chats', label: 'Org Chats', icon: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z', roles: ['super_admin'] },
      { path: '/admin/dashboard/contacts', label: 'Web Contacts', icon: 'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z', roles: ['super_admin'] },
      { path: '/admin/dashboard/media', label: 'Media', icon: 'M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4', roles: ['super_admin'] },
    ]
  },
  {
    title: 'System',
    items: [
      { path: '/admin/dashboard/reports', label: 'Reports', icon: 'M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z', roles: ['super_admin'] },
      { path: '/admin/dashboard/settings', label: 'Settings', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z', roles: ['super_admin'] },
      { path: '/admin/dashboard/profile', label: 'My Profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z', roles: ['super_admin'] },
    ]
  },
  {
    title: 'Super Admin',
    items: [
      { path: '/admin/dashboard/super-admin', label: 'System Panel', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', roles: ['super_admin'] },
      { path: '/admin/dashboard/roles', label: 'Role Permissions', icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z', roles: ['super_admin'] },
      { path: '/admin/dashboard/role-migration', label: 'Data Migration', icon: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15', roles: ['super_admin'] },
    ]
  },
]

function AdminLayout() {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [authDone, setAuthDone] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [unreadChats, setUnreadChats] = useState(0)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)')
    if (mq.matches) setSidebarOpen(false)
    const handler = (e: MediaQueryListEvent) => setSidebarOpen(!e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async u => {
      setUser(u)
      if (!u) { setAuthDone(true); return }
      try {
        const r = await getUserRole(u.uid)
        setRole(r)
        if (r === 'super_admin') {
          const needsChange = await checkForcePasswordChange(u.uid)
          setForcePasswordChange(needsChange)
        }
      } catch {} finally { setAuthDone(true) }
    })
    return unsub
  }, [])

  const fetchUnreadChats = useCallback(async () => {
    try {
      const convs = await getAllAdminConversations()
      const total = convs.reduce((sum, c) => sum + (c.unreadSuper || 0), 0)
      setUnreadChats(total)
    } catch {}
  }, [])

  useEffect(() => {
    if (role === 'super_admin') fetchUnreadChats()
    const interval = setInterval(fetchUnreadChats, 5000)
    return () => clearInterval(interval)
  }, [role, fetchUnreadChats])

  const [forcePasswordChange, setForcePasswordChange] = useState(false)
  const [pwCurrent, setPwCurrent] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwConfirm, setPwConfirm] = useState('')
  const [pwError, setPwError] = useState('')
  const [pwChanging, setPwChanging] = useState(false)

  const navigate = useNavigate()
  const location = useLocation()
  const dropdownRef = useRef<HTMLDivElement>(null)

  const handleLogout = () => {
    const email = auth.currentUser?.email || 'unknown'
    logActivity({ userName: email.split('@')[0], userEmail: email, action: 'Logout', details: 'Admin portal logout' }).catch(() => {})
    signOut(auth); navigate('/admin')
  }
  const closeSidebarMobile = () => { if (window.innerWidth < 900) setSidebarOpen(false) }
  useIdleTimeout(handleLogout, 3600000)

  const handleForcePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pwNew !== pwConfirm) { setPwError('Passwords do not match'); return }
    if (pwNew.length < 6) { setPwError('Password must be at least 6 characters'); return }
    setPwChanging(true); setPwError('')
    try {
      const credential = EmailAuthProvider.credential(user!.email!, pwCurrent)
      await reauthenticateWithCredential(user!, credential)
      await updatePassword(user!, pwNew)
      await clearForcePasswordChange(user!.uid)
      setForcePasswordChange(false)
      setPwCurrent(''); setPwNew(''); setPwConfirm('')
    } catch (err: any) {
      setPwError(err.message || 'Failed to change password')
    } finally { setPwChanging(false) }
  }

  if (!authDone) {
    return (
      <div className="admin-loading">
        <div className="spinner" />
        <p>Loading...</p>
      </div>
    )
  }

  if (!user || !role) {
    return <Navigate to="/admin" replace state={{ error: 'Please sign in first.' }} />
  }

  const isActive = (path: string) => {
    if (path === '/admin/dashboard') {
      return location.pathname === '/admin/dashboard'
    }
    return location.pathname.startsWith(path)
  }

  return (
    <div className="admin-shell admin-layout">
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <Link to="/admin/dashboard" className="admin-sidebar-brand" onClick={closeSidebarMobile}>
            <img src={logoImg} alt="Mondford Transport" className="admin-sidebar-logo" />
            <div>
              <span className="admin-brand-name">Mondford Transport Service</span>
              <span className="admin-brand-sub">Admin</span>
            </div>
          </Link>
        </div>

        <nav className="admin-sidebar-nav">
          {navGroups.map(group => {
            const visibleItems = group.items.filter(item => role && item.roles.includes(role))
            if (visibleItems.length === 0) return null
            
            return (
              <div key={group.title} className="admin-sidebar-group">
                <div className="admin-sidebar-label">{group.title}</div>
                {visibleItems.map(item => (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`admin-nav-item ${isActive(item.path) ? 'active' : ''}`}
                    onClick={closeSidebarMobile}
                    style={{ position: 'relative' }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="admin-nav-icon">
                      <path d={item.icon} />
                    </svg>
                    <span>{item.label}</span>
                    {item.label === 'Org Chats' && unreadChats > 0 && (
                      <span style={{
                        position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                        background: '#ef4444', color: '#fff', fontSize: '.65rem', fontWeight: 700,
                        minWidth: 18, height: 18, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        padding: '0 4px', boxShadow: '0 2px 4px rgba(239,68,68,.3)',
                      }}>{unreadChats > 99 ? '99+' : unreadChats}</span>
                    )}
                  </Link>
                ))}
              </div>
            )
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <Link to="/" className="admin-sidebar-action-link">← Back to Site</Link>
        </div>
      </aside>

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
              {navGroups.flatMap(g => g.items).find(i => isActive(i.path))?.label || 'Dashboard'}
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
                  {user?.displayName?.charAt(0).toUpperCase() || user?.email?.charAt(0).toUpperCase() || 'A'}
                </div>
                <div className="admin-profile-info">
                  <span className="admin-profile-name">{user?.displayName || user?.email?.split('@')[0] || 'Admin'}</span>
                  <span className="admin-profile-role">{role === 'super_admin' ? 'Super Admin' : role === 'admin' ? 'Administrator' : 'Staff'}</span>
                </div>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`admin-profile-chevron ${dropdownOpen ? 'open' : ''}`}>
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>

              {dropdownOpen && (
                <div className="admin-dropdown-menu">
                  <div className="admin-dropdown-header">
                    <span className="admin-dropdown-email">{user?.email}</span>
                  </div>
                  <div className="admin-dropdown-divider" />
                  <Link to="/admin/dashboard/profile" className="admin-dropdown-item" onClick={() => setDropdownOpen(false)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    My Profile
                  </Link>
                  <Link to="/admin/dashboard/activity" className="admin-dropdown-item" onClick={() => setDropdownOpen(false)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Activity Logs
                  </Link>
                  <Link to="/admin/dashboard/settings" className="admin-dropdown-item" onClick={() => setDropdownOpen(false)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Settings
                  </Link>
                  <div className="admin-dropdown-divider" />
                  <button onClick={handleLogout} className="admin-dropdown-item logout-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>

      {forcePasswordChange && (
        <div className="admin-modal-overlay">
          <div className="admin-modal" style={{ maxWidth: '440px' }}>
            <div className="admin-modal-header">
              <h3>Change Required Password</h3>
            </div>
            <form onSubmit={handleForcePasswordChange}>
              <div className="admin-modal-body">
                <div style={{ background: '#fef3c7', color: '#92400e', padding: '12px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.9rem' }}>
                  Your administrator requires you to change your password before continuing.
                </div>
                <div className="admin-form-group">
                  <label>Current Password</label>
                  <input type="password" className="admin-input" value={pwCurrent} onChange={e => setPwCurrent(e.target.value)} required />
                </div>
                <div className="admin-form-group">
                  <label>New Password</label>
                  <input type="password" className="admin-input" value={pwNew} onChange={e => setPwNew(e.target.value)} required minLength={6} placeholder="Min 6 characters" />
                </div>
                <div className="admin-form-group">
                  <label>Confirm New Password</label>
                  <input type="password" className="admin-input" value={pwConfirm} onChange={e => setPwConfirm(e.target.value)} required />
                </div>
                {pwError && <div className="admin-error-message" style={{ marginBottom: '12px' }}>{pwError}</div>}
              </div>
              <div className="admin-modal-footer">
                <button type="submit" className="admin-btn admin-btn-primary" disabled={pwChanging} style={{ width: '100%' }}>
                  {pwChanging ? 'Changing Password...' : 'Change Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminLayout
