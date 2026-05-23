import { Link } from 'react-router-dom'

function ContactSummary() {
  return (
    <section className="summary-section" style={{
      padding: '80px 24px',
      background: 'linear-gradient(135deg, #008f37, #006b28)',
      color: '#fff',
    }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div className="summary-grid" style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 40,
          alignItems: 'center',
        }}>
          <div>
            <h2 style={{ fontSize: '2.2rem', fontWeight: 800, marginBottom: 16, lineHeight: 1.2 }}>
              Get in Touch
            </h2>
            <p style={{ fontSize: '1.1rem', lineHeight: 1.7, opacity: .9, marginBottom: 32, maxWidth: 480 }}>
              Have a question, feedback, or need assistance? Our team is here to help you 24/7.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {[
                { label: 'Phone', value: '+233 24 000 0000', icon: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z' },
                { label: 'Email', value: 'info@mondfordtransport.com', icon: 'M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z M22 6l-10 7L2 6' },
                { label: 'Head Office', value: 'Accra, Ghana', icon: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 12,
                    background: 'rgba(255,255,255,.15)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 18, height: 18 }}>
                      <path d={item.icon} />
                    </svg>
                  </div>
                  <div>
                    <p style={{ fontSize: '.75rem', opacity: .6, marginBottom: 2 }}>{item.label}</p>
                    <p style={{ fontWeight: 600 }}>{item.value}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div style={{
            borderRadius: 24,
            overflow: 'hidden',
            boxShadow: '0 20px 60px rgba(0,0,0,.2)',
            background: 'rgba(255,255,255,.08)',
          }}>
            <svg viewBox="0 0 400 350" style={{ width: '100%', height: 350, display: 'block' }}>
              <defs>
                <linearGradient id="cbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.12)" /><stop offset="100%" stopColor="rgba(255,255,255,.04)" /></linearGradient>
                <linearGradient id="cs1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.4)" /><stop offset="100%" stopColor="rgba(255,255,255,.1)" /></linearGradient>
                <linearGradient id="cs2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgba(255,255,255,.3)" /><stop offset="100%" stopColor="rgba(255,255,255,.05)" /></linearGradient>
              </defs>
              <rect width="400" height="350" rx="12" fill="url(#cbg)" />
              {/* Phone illustration */}
              <rect x="140" y="40" width="120" height="230" rx="20" fill="url(#cs1)" />
              {/* Phone screen */}
              <rect x="150" y="54" width="100" height="190" rx="12" fill="#1e293b" />
              {/* Phone notch */}
              <rect x="185" y="54" width="30" height="6" rx="3" fill="#0f172a" />
              {/* Screen content - chat bubbles */}
              <rect x="158" y="70" width="70" height="20" rx="10" fill="#008f37" />
              <rect x="170" y="96" width="58" height="16" rx="8" fill="#334155" />
              <rect x="158" y="118" width="84" height="20" rx="10" fill="#008f37" />
              <rect x="172" y="144" width="50" height="16" rx="8" fill="#334155" />
              <rect x="158" y="166" width="76" height="20" rx="10" fill="#008f37" />
              <rect x="170" y="192" width="54" height="16" rx="8" fill="#334155" />
              <rect x="158" y="214" width="80" height="20" rx="10" fill="#008f37" />
              {/* Home button */}
              <circle cx="200" cy="256" r="6" fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="1.5" />
              {/* Support agents */}
              <circle cx="80" cy="280" r="18" fill="url(#cs2)" />
              <circle cx="80" cy="280" r="6" fill="rgba(255,255,255,.3)" />
              <path d="M68 280c0-7 5-12 12-12s12 5 12 12" fill="rgba(255,255,255,.15)" />
              <circle cx="320" cy="280" r="18" fill="url(#cs2)" />
              <circle cx="320" cy="280" r="6" fill="rgba(255,255,255,.3)" />
              <path d="M308 280c0-7 5-12 12-12s12 5 12 12" fill="rgba(255,255,255,.15)" />
              {/* Headset */}
              <path d="M280 120c0-44-36-80-80-80s-80 36-80 80" stroke="rgba(255,255,255,.15)" strokeWidth="2" fill="none" strokeLinecap="round" />
              <rect x="112" y="135" width="16" height="24" rx="4" fill="rgba(255,255,255,.2)" />
              <rect x="272" y="135" width="16" height="24" rx="4" fill="rgba(255,255,255,.2)" />
              {/* Call button */}
              <circle cx="200" cy="310" r="16" fill="rgba(255,255,255,.12)" />
              <path d="M196 305l-4 2-1 2 1 2 1 1 1 1 2 1 2 1 2-1 2-4" stroke="rgba(255,255,255,.4)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              {/* Pulse rings */}
              <circle cx="200" cy="310" r="24" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="1.5" />
              <circle cx="200" cy="310" r="32" fill="none" stroke="rgba(255,255,255,.04)" strokeWidth="1" />
            </svg>
          </div>
        </div>
        <div style={{ textAlign: 'center', marginTop: 40 }}>
          <Link to="/contact" style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            background: '#fff',
            color: '#008f37',
            border: 'none',
            padding: '14px 32px',
            borderRadius: 999,
            fontWeight: 600,
            fontSize: '1rem',
            textDecoration: 'none',
            transition: 'background .2s',
          }}>
            Contact Us
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: 18, height: 18 }}>
              <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
            </svg>
          </Link>
        </div>
      </div>
    </section>
  )
}

export default ContactSummary
