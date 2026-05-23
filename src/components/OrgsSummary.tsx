import { Link } from 'react-router-dom'

function OrgsSummary() {
  return (
    <section className="summary-section" style={{ padding: '80px 24px', background: '#fff' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div className="summary-grid" style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 40,
          alignItems: 'center',
        }}>
          <div style={{
            borderRadius: 24,
            overflow: 'hidden',
            boxShadow: '0 20px 60px rgba(0,0,0,.08)',
            background: '#f0fdf4',
          }}>
            <svg viewBox="0 0 400 350" style={{ width: '100%', height: 350, display: 'block' }}>
              <defs>
                <linearGradient id="obg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#f0fdf4" /><stop offset="100%" stopColor="#dcfce7" /></linearGradient>
                <linearGradient id="og1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#008f37" /><stop offset="100%" stopColor="#006b28" /></linearGradient>
                <linearGradient id="og2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#059669" /><stop offset="100%" stopColor="#047857" /></linearGradient>
              </defs>
              <rect width="400" height="350" fill="url(#obg)" />
              {/* Dashboard screen */}
              <rect x="60" y="40" width="280" height="200" rx="12" fill="#1e293b" />
              <rect x="60" y="40" width="280" height="32" rx="12" fill="#0f172a" />
              <rect x="60" y="58" width="280" height="14" fill="#0f172a" />
              {/* Screen dots */}
              <circle cx="80" cy="56" r="4" fill="#ef4444" />
              <circle cx="94" cy="56" r="4" fill="#facc15" />
              <circle cx="108" cy="56" r="4" fill="#22c55e" />
              {/* Dashboard content */}
              <rect x="80" y="90" width="120" height="60" rx="6" fill="#334155" />
              <rect x="90" y="100" width="30" height="16" rx="3" fill="#22c55e" opacity=".6" />
              <rect x="90" y="120" width="40" height="6" rx="2" fill="#64748b" />
              <rect x="90" y="130" width="50" height="4" rx="2" fill="#475569" />
              <rect x="210" y="90" width="110" height="60" rx="6" fill="#334155" />
              <rect x="220" y="100" width="30" height="16" rx="3" fill="#3b82f6" opacity=".6" />
              <rect x="220" y="120" width="40" height="6" rx="2" fill="#64748b" />
              <rect x="220" y="130" width="50" height="4" rx="2" fill="#475569" />
              <rect x="80" y="165" width="240" height="8" rx="4" fill="#334155" />
              <rect x="80" y="180" width="240" height="8" rx="4" fill="#334155" />
              <rect x="80" y="195" width="160" height="8" rx="4" fill="#334155" />
              <rect x="250" y="195" width="70" height="8" rx="4" fill="#22c55e" opacity=".4" />
              {/* People icons */}
              <circle cx="120" cy="275" r="10" fill="url(#og1)" />
              <circle cx="120" cy="275" r="4" fill="#fff" opacity=".4" />
              <circle cx="160" cy="275" r="10" fill="url(#og2)" />
              <circle cx="160" cy="275" r="4" fill="#fff" opacity=".4" />
              <circle cx="100" cy="315" r="20" fill="url(#og1)" />
              <path d="M85 315c0-8 6-15 15-15s15 7 15 15" fill="#fff" opacity=".3" />
              <circle cx="140" cy="310" r="18" fill="url(#og2)" />
              <path d="M128 310c0-7 5-13 12-13s12 6 12 13" fill="#fff" opacity=".3" />
              <circle cx="200" cy="270" r="8" fill="url(#og1)" opacity=".7" />
              {/* Connection lines */}
              <path d="M130 275 Q180 250 152 275" stroke="#008f37" strokeWidth="1.5" fill="none" opacity=".3" />
              <path d="M200 270 Q220 290 180 310" stroke="#008f37" strokeWidth="1.5" fill="none" opacity=".25" strokeDasharray="3 3" />
            </svg>
          </div>
          <div>
            <div style={{
              display: 'inline-block',
              background: '#008f3715',
              color: '#008f37',
              fontWeight: 700,
              fontSize: '.8rem',
              padding: '6px 14px',
              borderRadius: 999,
              marginBottom: 14,
              textTransform: 'uppercase',
              letterSpacing: '.5px',
            }}>
              For Organizations
            </div>
            <h2 style={{ fontSize: '2.2rem', fontWeight: 800, color: '#1e293b', marginBottom: 16, lineHeight: 1.2 }}>
              Streamline Your Staff Transportation
            </h2>
            <p style={{ fontSize: '1.1rem', color: '#64748b', lineHeight: 1.7, marginBottom: 24 }}>
              Dedicated portal for organizations to manage employee commuting, track attendance,
              send bulk SMS, and oversee vehicle reports — all from one dashboard.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 32 }}>
              {[
                'Employee attendance tracking with QR check-in',
                'Bulk SMS messaging to all staff',
                'Dedicated bus assignments & driver management',
                'Real-time commute scheduling & vehicle reports',
              ].map(item => (
                <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="#008f37" strokeWidth="2" style={{ width: 20, height: 20, flexShrink: 0 }}>
                    <path d="M21.801 10A10 10 0 1 1 17 3.335" />
                    <path d="m9 11 3 3L22 4" />
                  </svg>
                  <span style={{ color: '#475569', fontSize: '.95rem' }}>{item}</span>
                </div>
              ))}
            </div>
            <Link to="/subscribe" style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: '#008f37',
              color: '#fff',
              border: 'none',
              padding: '14px 32px',
              borderRadius: 999,
              fontWeight: 600,
              fontSize: '1rem',
              textDecoration: 'none',
              transition: 'background .2s',
            }}>
              Register Your Organization
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 18, height: 18 }}>
                <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
              </svg>
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

export default OrgsSummary
