function StatsSection() {
  const stats = [
    {
      value: '500+', label: 'Daily Trips',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 28, height: 28 }}>
          <defs>
            <linearGradient id="s1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#00c853" /><stop offset="100%" stopColor="#008f37" /></linearGradient>
            <linearGradient id="s1a" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.35)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" /></linearGradient>
          </defs>
          <rect x="3" y="7" width="18" height="12" rx="3" fill="url(#s1)" />
          <rect x="5" y="9" width="4" height="4" rx="1" fill="url(#s1a)" />
          <rect x="11" y="9" width="4" height="4" rx="1" fill="url(#s1a)" />
          <rect x="17" y="9" width="4" height="4" rx="1" fill="url(#s1a)" />
          <rect x="3" y="5" width="18" height="3" rx="1.5" fill="#00e676" opacity=".6" />
          <circle cx="7" cy="19" r="2" fill="#1e293b" />
          <circle cx="7" cy="19" r="1.3" fill="#e2e8f0" />
          <circle cx="17" cy="19" r="2" fill="#1e293b" />
          <circle cx="17" cy="19" r="1.3" fill="#e2e8f0" />
        </svg>
      ),
      color: '#008f37',
    },
    {
      value: '50+', label: 'Destinations',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 28, height: 28 }}>
          <defs>
            <linearGradient id="s2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#60a5fa" /><stop offset="100%" stopColor="#2563eb" /></linearGradient>
            <linearGradient id="s2a" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.5)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" /></linearGradient>
          </defs>
          <circle cx="12" cy="10" r="9" fill="url(#s2)" opacity=".15" />
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="url(#s2)" />
          <circle cx="12" cy="9" r="3" fill="url(#s2a)" />
          <circle cx="12" cy="9" r="1.5" fill="#fff" />
        </svg>
      ),
      color: '#2563eb',
    },
    {
      value: '1M+', label: 'Happy Customers',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 28, height: 28 }}>
          <defs>
            <linearGradient id="s3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#facc15" /><stop offset="100%" stopColor="#eab308" /></linearGradient>
            <linearGradient id="s3a" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.5)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" /></linearGradient>
          </defs>
          <circle cx="17" cy="8" r="4" fill="url(#s3)" />
          <circle cx="17" cy="8" r="1.5" fill="url(#s3a)" />
          <circle cx="7" cy="8" r="4" fill="url(#s3)" opacity=".7" />
          <circle cx="7" cy="8" r="1.5" fill="url(#s3a)" opacity=".7" />
          <path d="M12 14c5 0 7 3 7 5H5c0-2 2-5 7-5z" fill="url(#s3)" />
          <path d="M10 14.5s.8 1.5 2 1.5 2-1.5 2-1.5" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <path d="M14.5 7a2 2 0 0 1 0-2" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </svg>
      ),
      color: '#eab308',
    },
    {
      value: '99%', label: 'On-Time Rate',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 28, height: 28 }}>
          <defs>
            <linearGradient id="s4" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#fb923c" /><stop offset="100%" stopColor="#ea580c" /></linearGradient>
            <linearGradient id="s4a" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.4)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" /></linearGradient>
          </defs>
          <circle cx="12" cy="12" r="10" fill="url(#s4)" opacity=".12" />
          <circle cx="12" cy="12" r="9" fill="none" stroke="url(#s4)" strokeWidth="2" />
          <circle cx="12" cy="12" r="9" fill="url(#s4)" opacity=".15" />
          <path d="M12 6v6l4 2" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2" fill="url(#s4a)" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2" stroke="#ea580c" strokeWidth="1.5" strokeLinecap="round" opacity=".4" />
        </svg>
      ),
      color: '#ea580c',
    },
  ]

  return (
    <section className="stats-section" style={{ padding: '80px 24px', background: '#f8fafc' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto 56px', textAlign: 'center' }}>
        <h2 style={{ fontSize: '2.2rem', fontWeight: 800, color: '#1e293b', marginBottom: 12 }}>Mondford by the Numbers</h2>
        <p style={{ fontSize: '1.15rem', color: '#64748b', maxWidth: 600, margin: '0 auto', lineHeight: 1.7 }}>
          From daily commuters to long-distance travelers, thousands trust us to get them where they're going — safely and on time.
        </p>
      </div>
      <div className="stats-grid" style={{
        maxWidth: 1280, margin: '0 auto', display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)', gap: 32
      }}>
        {stats.map(s => (
          <div key={s.label} className="stat-card" style={{
            textAlign: 'center', padding: '40px 24px', background: '#fff', borderRadius: 20,
            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -1px rgba(0,0,0,0.06)',
            transition: 'transform 0.3s ease',
          }}>
            <div style={{
              width: 56, height: 56, borderRadius: 16, background: `${s.color}15`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px',
              color: s.color
            }}>
              {s.icon}
            </div>
            <div className="stat-value" style={{ fontSize: '2.5rem', fontWeight: 800, color: '#1e293b', marginBottom: 8 }}>{s.value}</div>
            <div className="stat-label" style={{ fontSize: '1.1rem', fontWeight: 600, color: '#64748b' }}>{s.label}</div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default StatsSection
