import { useNavigate, useLocation } from 'react-router-dom'

type Tab = 'dashboard' | 'employees' | 'qrcode' | 'board' | 'vehicle' | 'profile'

const tabIcons: Record<Tab, string> = {
  dashboard: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  employees: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z',
  qrcode: 'M3 7V5a2 2 0 012-2h2M3 17v2a2 2 0 002 2h2M17 3h2a2 2 0 012 2v2M17 21h2a2 2 0 002-2v-2',
  board: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01',
  vehicle: 'M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4',
  profile: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
}

interface DriverSidebarProps {
  tabs: { key: Tab; label: string }[]
  driverName: string
  onSignOut: () => void
  sidebarOpen: boolean
  onToggleSidebar: () => void
}

function DriverSidebar({ tabs, driverName: _driverName, onSignOut, sidebarOpen, onToggleSidebar }: DriverSidebarProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const activeTab = (location.pathname.split('/').pop() || 'dashboard') as Tab

  return (
    <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
      <div className="admin-sidebar-header">
        <div className="admin-sidebar-brand" style={{ cursor: 'default', textDecoration: 'none' }}>
          <div style={{
            width: 36, height: 36, borderRadius: 8, background: '#008f37',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 800, fontSize: 16, flexShrink: 0,
          }}>M</div>
          <div>
            <span className="admin-brand-name">Mondford</span>
            <span className="admin-brand-sub">Driver Portal</span>
          </div>
        </div>
        <button className="driver-sidebar-close" onClick={onToggleSidebar} aria-label="Close sidebar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
            <path d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <nav className="admin-sidebar-nav">
        <div className="admin-sidebar-group">
          <div className="admin-sidebar-label">Operations</div>
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => { navigate(`/driver/portal/${t.key}`); onToggleSidebar() }}
              className={`admin-nav-item ${activeTab === t.key ? 'active' : ''}`}
              style={{ width: '100%', border: 'none', background: activeTab === t.key ? '' : 'transparent', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="admin-nav-icon">
                <path d={tabIcons[t.key]} />
              </svg>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </nav>

      <div className="admin-sidebar-footer" style={{ borderTop: '1px solid #334155' }}>
        <button onClick={onSignOut} className="admin-sidebar-action-link" style={{ background: 'transparent', border: 'none', width: '100%', textAlign: 'left', cursor: 'pointer', color: '#fca5a5', padding: 0 }}>
          Sign Out
        </button>
        <a href="/" className="admin-sidebar-action-link" style={{ display: 'block', marginTop: 12 }}>← Back to Site</a>
      </div>
    </aside>
  )
}

export default DriverSidebar