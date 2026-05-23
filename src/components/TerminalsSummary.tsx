import { Link } from 'react-router-dom'

const terminals = [
  { city: 'Accra', name: 'Mondford Transport Terminal — Accra', address: 'Circle Bus Station, Accra Central', phone: '024 000 0001' },
  { city: 'Kumasi', name: 'Mondford Transport Terminal — Kumasi', address: 'Race Course, Kumasi', phone: '024 000 0002' },
  { city: 'Takoradi', name: 'Mondford Transport Terminal — Takoradi', address: 'Market Circle, Takoradi', phone: '024 000 0003' },
]

const TerminalGraphic = () => (
  <svg viewBox="0 0 400 180" style={{ width: '100%', height: 180, display: 'block' }}>
    <defs>
      <linearGradient id="tbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#f0fdf4" /><stop offset="100%" stopColor="#dcfce7" /></linearGradient>
      <linearGradient id="tgr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#008f37" /><stop offset="100%" stopColor="#006b28" /></linearGradient>
    </defs>
    <rect width="400" height="180" rx="12" fill="url(#tbg)" />
    {/* Building */}
    <rect x="120" y="40" width="160" height="110" rx="6" fill="url(#tgr)" />
    {/* Roof */}
    <polygon points="110,48 200,12 290,48" fill="#00e676" opacity=".5" />
    {/* Door */}
    <rect x="180" y="100" width="40" height="50" rx="4" fill="#004d1a" />
    {/* Windows */}
    {[138, 186, 234].map(x => (
      <rect key={x} x={x} y="56" width="24" height="32" rx="3" fill="rgba(255,255,255,.25)" />
    ))}
    {/* Bus waiting */}
    <rect x="20" y="95" width="70" height="30" rx="6" fill="#f59e0b" />
    <circle cx="36" cy="125" r="7" fill="#1e293b" />
    <circle cx="36" cy="125" r="3.5" fill="#e2e8f0" />
    <circle cx="74" cy="125" r="7" fill="#1e293b" />
    <circle cx="74" cy="125" r="3.5" fill="#e2e8f0" />
    {/* Ground */}
    <rect y="148" width="400" height="32" fill="#e0e7eb" rx="4" />
    {/* Flag */}
    <line x1="200" y1="12" x2="200" y2="2" stroke="#008f37" strokeWidth="2" />
    <rect x="202" y="2" width="12" height="8" rx="1" fill="#008f37" />
  </svg>
)

function TerminalsSummary() {
  return (
    <section className="summary-section" style={{ padding: '80px 24px', background: '#fff' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <h2 style={{ fontSize: '2.2rem', fontWeight: 800, color: '#1e293b', marginBottom: 12 }}>Our Terminals</h2>
          <p style={{ fontSize: '1.15rem', color: '#64748b', maxWidth: 600, margin: '0 auto', lineHeight: 1.7 }}>
            Find us at conveniently located terminals across Ghana's major cities.
          </p>
        </div>
        <div className="summary-grid" style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 24,
        }}>
          {terminals.map(t => (
            <div key={t.city} className="summary-card" style={{
              borderRadius: 20,
              overflow: 'hidden',
              background: '#f8fafc',
              border: '1px solid #f1f5f9',
            }}>
              <TerminalGraphic />
              <div style={{ padding: 24 }}>
                <div style={{
                  display: 'inline-block',
                  background: '#008f3715',
                  color: '#008f37',
                  fontWeight: 700,
                  fontSize: '.8rem',
                  padding: '4px 12px',
                  borderRadius: 999,
                  marginBottom: 10,
                }}>{t.city}</div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e293b', marginBottom: 6 }}>{t.name}</h3>
                <p style={{ color: '#64748b', fontSize: '.9rem', marginBottom: 4 }}>{t.address}</p>
                <p style={{ color: '#64748b', fontSize: '.9rem' }}>{t.phone}</p>
              </div>
            </div>
          ))}
        </div>
        <div style={{ textAlign: 'center', marginTop: 32 }}>
          <Link to="/terminals" className="cta-btn" style={{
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
            View All Terminals
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 18, height: 18 }}>
              <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
            </svg>
          </Link>
        </div>
      </div>
    </section>
  )
}

export default TerminalsSummary
