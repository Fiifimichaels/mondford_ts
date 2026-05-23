import { Link } from 'react-router-dom'

const services = [
  {
    title: 'Passenger Transport',
    desc: 'Comfortable intercity bus travel across 15+ cities in Ghana. Free WiFi, AC, and onboard entertainment.',
    link: '/services',
    graphic: (
      <svg viewBox="0 0 400 200" style={{ width: '100%', height: 200, display: 'block' }}>
        <defs>
          <linearGradient id="svc1bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#f0fdf4" /><stop offset="100%" stopColor="#dcfce7" /></linearGradient>
          <linearGradient id="svc1b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#00c853" /><stop offset="100%" stopColor="#008f37" /></linearGradient>
          <linearGradient id="svc1w" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.5)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" /></linearGradient>
        </defs>
        <rect width="400" height="200" rx="12" fill="url(#svc1bg)" />
        <rect y="140" width="400" height="60" fill="#e0e7eb" rx="4" />
        <rect y="148" width="400" height="52" fill="#cbd5e1" rx="2" />
        {/* Bus body */}
        <rect x="80" y="60" width="240" height="80" rx="12" fill="url(#svc1b)" />
        {/* Bus roof */}
        <path d="M100 60V48a8 8 0 0 1 8-8h40l10-12h84l10 12h40a8 8 0 0 1 8 8v12" fill="#00e676" opacity=".3" />
        {/* Bus stripe */}
        <rect x="80" y="110" width="240" height="4" fill="rgba(255,255,255,.15)" />
        {/* Windows */}
        {[110, 150, 190, 230, 270].map(x => (
          <rect key={x} x={x} y="72" width="30" height="28" rx="4" fill="url(#svc1w)" />
        ))}
        {/* Wheels */}
        <circle cx="130" cy="140" r="16" fill="#1e293b" />
        <circle cx="130" cy="140" r="8" fill="#e2e8f0" />
        <circle cx="270" cy="140" r="16" fill="#1e293b" />
        <circle cx="270" cy="140" r="8" fill="#e2e8f0" />
        {/* Headlight */}
        <rect x="310" y="86" width="8" height="16" rx="4" fill="#fef08a" />
        {/* Road lines */}
        <line x1="40" y1="172" x2="120" y2="172" stroke="#94a3b8" strokeWidth="3" strokeDasharray="8 8" />
        <line x1="160" y1="172" x2="240" y2="172" stroke="#94a3b8" strokeWidth="3" strokeDasharray="8 8" />
        <line x1="280" y1="172" x2="360" y2="172" stroke="#94a3b8" strokeWidth="3" strokeDasharray="8 8" />
        {/* Sun */}
        <circle cx="340" cy="36" r="16" fill="#fef08a" opacity=".5" />
        <circle cx="340" cy="36" r="10" fill="#fef08a" opacity=".8" />
      </svg>
    ),
  },
  {
    title: 'Parcel Delivery',
    desc: 'Fast and reliable parcel shipping between major cities. Track your package every step of the way.',
    link: '/services',
    graphic: (
      <svg viewBox="0 0 400 200" style={{ width: '100%', height: 200, display: 'block' }}>
        <defs>
          <linearGradient id="svc2bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#f0f9ff" /><stop offset="100%" stopColor="#dbeafe" /></linearGradient>
          <linearGradient id="svc2b" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#60a5fa" /><stop offset="100%" stopColor="#2563eb" /></linearGradient>
          <linearGradient id="svc2l" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.6)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" /></linearGradient>
        </defs>
        <rect width="400" height="200" rx="12" fill="url(#svc2bg)" />
        {/* Large box */}
        <rect x="105" y="45" width="120" height="110" rx="8" fill="url(#svc2b)" />
        {/* Box lid */}
        <rect x="95" y="38" width="140" height="18" rx="4" fill="#93c5fd" />
        {/* Box lid highlight */}
        <rect x="95" y="38" width="140" height="6" rx="2" fill="url(#svc2l)" />
        {/* Box tape */}
        <rect x="150" y="48" width="30" height="107" rx="2" fill="rgba(255,255,255,.15)" />
        {/* Box highlight */}
        <rect x="105" y="45" width="12" height="110" rx="4" fill="url(#svc2l)" />
        {/* Small box */}
        <rect x="240" y="75" width="70" height="60" rx="6" fill="#f59e0b" />
        <rect x="235" y="70" width="80" height="12" rx="3" fill="#fbbf24" />
        <rect x="265" y="75" width="20" height="60" rx="2" fill="rgba(255,255,255,.15)" />
        {/* Small box highlight */}
        <rect x="240" y="75" width="8" height="60" rx="3" fill="rgba(255,255,255,.3)" />
        {/* Bottom line */}
        <line x1="60" y1="172" x2="340" y2="172" stroke="#93c5fd" strokeWidth="2" strokeDasharray="6 4" opacity=".5" />
        {/* Tag */}
        <circle cx="148" cy="112" r="4" fill="#fff" opacity=".6" />
        <circle cx="148" cy="112" r="2" fill="#2563eb" />
      </svg>
    ),
  },
  {
    title: 'Tour & Travel',
    desc: 'Explore Ghana with curated tour packages. Group travel, sightseeing, and guided experiences.',
    link: '/services',
    graphic: (
      <svg viewBox="0 0 400 200" style={{ width: '100%', height: 200, display: 'block' }}>
        <defs>
          <linearGradient id="svc3bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#fefce8" /><stop offset="100%" stopColor="#fef9c3" /></linearGradient>
          <linearGradient id="svc3b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#facc15" /><stop offset="100%" stopColor="#eab308" /></linearGradient>
          <linearGradient id="svc3g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#34d399" /><stop offset="100%" stopColor="#059669" /></linearGradient>
        </defs>
        <rect width="400" height="200" rx="12" fill="url(#svc3bg)" />
        {/* Compass circle */}
        <circle cx="160" cy="100" r="58" fill="url(#svc3b)" opacity=".08" />
        <circle cx="160" cy="100" r="50" fill="none" stroke="url(#svc3b)" strokeWidth="5" opacity=".3" />
        <circle cx="160" cy="100" r="45" fill="none" stroke="url(#svc3b)" strokeWidth="2" opacity=".5" />
        {/* Compass needle N */}
        <polygon points="160,58 154,100 166,100" fill="#ea580c" />
        <polygon points="160,142 154,100 166,100" fill="#fcd34d" />
        {/* Compass needle E */}
        <polygon points="202,100 160,94 160,106" fill="#ea580c" opacity=".6" />
        <polygon points="118,100 160,94 160,106" fill="#fcd34d" opacity=".6" />
        {/* Center dot */}
        <circle cx="160" cy="100" r="5" fill="#ea580c" />
        <circle cx="160" cy="100" r="2.5" fill="#fff" />
        {/* Direction labels */}
        <text x="160" y="48" textAnchor="middle" fontSize="11" fontWeight="700" fill="#ea580c">N</text>
        <text x="160" y="168" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fcd34d">S</text>
        <text x="220" y="104" textAnchor="middle" fontSize="11" fontWeight="700" fill="#ea580c" opacity=".6">E</text>
        <text x="100" y="104" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fcd34d" opacity=".6">W</text>
        {/* Mountain */}
        <polygon points="260,175 300,75 340,175" fill="url(#svc3g)" opacity=".6" />
        <polygon points="300,75 315,100 285,100" fill="#fff" opacity=".3" />
        {/* Small mountain */}
        <polygon points="280,175 310,110 340,175" fill="url(#svc3g)" opacity=".4" />
        {/* Sun */}
        <circle cx="350" cy="40" r="12" fill="#facc15" opacity=".5" />
      </svg>
    ),
  },
]

function ServicesSummary() {
  return (
    <section className="summary-section" style={{ padding: '80px 24px', background: '#f8fafc' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <h2 style={{ fontSize: '2.2rem', fontWeight: 800, color: '#1e293b', marginBottom: 12 }}>Our Services</h2>
          <p style={{ fontSize: '1.15rem', color: '#64748b', maxWidth: 600, margin: '0 auto', lineHeight: 1.7 }}>
            Whether you're traveling across regions, sending a package, or exploring Ghana — we've got you covered.
          </p>
        </div>
        <div className="summary-grid" style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 24,
        }}>
          {services.map(s => (
            <Link to={s.link} key={s.title} className="summary-card" style={{
              display: 'block',
              borderRadius: 20,
              overflow: 'hidden',
              background: '#fff',
              boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
              textDecoration: 'none',
              color: 'inherit',
              transition: 'transform .3s ease, box-shadow .3s ease',
            }}>
              {s.graphic}
              <div style={{ padding: 24 }}>
                <h3 style={{ fontSize: '1.3rem', fontWeight: 700, color: '#1e293b', marginBottom: 8 }}>{s.title}</h3>
                <p style={{ color: '#64748b', lineHeight: 1.6, fontSize: '.95rem' }}>{s.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

export default ServicesSummary
