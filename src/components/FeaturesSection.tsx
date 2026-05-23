function FeaturesSection() {
  const features = [
    {
      title: 'Safe & Secure',
      desc: 'Your safety is our top priority with modern vehicles and experienced drivers',
      color: '#059669',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 32, height: 32 }}>
          <defs>
            <linearGradient id="f1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#34d399" /><stop offset="100%" stopColor="#059669" /></linearGradient>
            <linearGradient id="f1a" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.4)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" /></linearGradient>
          </defs>
          <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" fill="url(#f1)" stroke="url(#f1a)" strokeWidth=".5" />
          <path d="M9 12l2 2 4-4" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      title: 'Free WiFi',
      desc: 'Stay connected throughout your journey with complimentary high-speed internet',
      color: '#2563eb',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 32, height: 32 }}>
          <defs>
            <linearGradient id="f2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#60a5fa" /><stop offset="100%" stopColor="#2563eb" /></linearGradient>
            <linearGradient id="f2a" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.5)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" /></linearGradient>
          </defs>
          <path d="M2 8.82a15 15 0 0 1 20 0" stroke="url(#f2)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 12.86a10 10 0 0 1 14 0" stroke="url(#f2)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8.5 16.43a5 5 0 0 1 7 0" stroke="url(#f2)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="20" r="2" fill="url(#f2)" />
          <circle cx="12" cy="20" r=".8" fill="#fff" />
        </svg>
      ),
    },
    {
      title: '24/7 Support',
      desc: 'Round-the-clock customer service to assist you whenever you need help',
      color: '#7c3aed',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 32, height: 32 }}>
          <defs>
            <linearGradient id="f3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#a78bfa" /><stop offset="100%" stopColor="#7c3aed" /></linearGradient>
            <linearGradient id="f3a" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.35)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" /></linearGradient>
          </defs>
          <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" fill="url(#f3)" fillOpacity=".12" stroke="url(#f3)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M3 17v-2" stroke="url(#f3)" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="10" r="1.5" fill="url(#f3a)" />
          <circle cx="16" cy="10" r="1.5" fill="url(#f3a)" />
          <circle cx="8" cy="10" r="1.5" fill="url(#f3a)" />
        </svg>
      ),
    },
    {
      title: 'Premium Comfort',
      desc: 'Spacious seats, air conditioning, and entertainment for a relaxing journey',
      color: '#ea580c',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" style={{ width: 32, height: 32 }}>
          <defs>
            <linearGradient id="f4" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#fb923c" /><stop offset="100%" stopColor="#ea580c" /></linearGradient>
            <linearGradient id="f4a" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.5)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" /></linearGradient>
          </defs>
          <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" fill="url(#f4)" stroke="url(#f4a)" strokeWidth=".5" />
          <path d="M9.5 11.5l2 2 3-3" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
  ]

  return (
    <section className="features-section" style={{ padding: '100px 24px', background: '#fff' }}>
      <div className="features-container" style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div className="features-header" style={{ textAlign: 'center', marginBottom: 64 }}>
          <h2 style={{ fontSize: '2.5rem', fontWeight: 800, color: '#1e293b', marginBottom: 16 }}>Why Choose Mondford Transport?</h2>
          <p style={{ fontSize: '1.2rem', color: '#64748b', maxWidth: 640, margin: '0 auto', lineHeight: 1.7 }}>We go beyond just getting you from A to B. Every seat, every route, every ride is built around your comfort and peace of mind.</p>
        </div>
        <div className="features-grid" style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 32
        }}>
          {features.map(f => (
            <div key={f.title} className="feature-card" style={{
              padding: 40, borderRadius: 24, background: '#f8fafc', border: '1px solid #f1f5f9',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
            }}>
              <div className="feature-icon" style={{
                width: 64, height: 64, borderRadius: 16, background: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24,
                color: f.color, boxShadow: '0 4px 12px rgba(0,0,0,0.05)'
              }}>
                {f.icon}
              </div>
              <h3 style={{ fontSize: '1.4rem', fontWeight: 700, color: '#1e293b', marginBottom: 12 }}>{f.title}</h3>
              <p style={{ color: '#64748b', lineHeight: 1.6, fontSize: '1.05rem' }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default FeaturesSection
