import { useState, useEffect } from 'react'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { getContactSettings, type ContactSettings } from '../services/firestore'
import logoImg from '../assets/logo.png'

const DEFAULT_CONTACT: ContactSettings = {
  phones: ['+233243762748'],
  emails: ['info@mondfordtransport.com'],
  whatsapp: '+233243762748',
}

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/services', label: 'Services', end: false },
  { to: '/terminals', label: 'Terminals', end: false },
  { to: '/contact', label: 'Contact', end: false },
  { to: '/subscribe', label: 'For Organizations', end: false },
]

function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [contact, setContact] = useState<ContactSettings>(DEFAULT_CONTACT)

  useEffect(() => {
    getContactSettings().then(setContact).catch(() => {})
  }, [])

  useEffect(() => {
    const setHeight = () => {
      const el = document.querySelector('.header')
      if (el) {
        const h = el.getBoundingClientRect().height
        document.documentElement.style.setProperty('--header-height', `${h}px`)
      }
    }
    setHeight()
    const ro = new ResizeObserver(setHeight)
    const headerEl = document.querySelector('.header')
    if (headerEl) ro.observe(headerEl)
    window.addEventListener('resize', setHeight)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', setHeight)
    }
  }, [])
  const navigate = useNavigate()
  const location = useLocation()

  const isOrgActive = location.pathname === '/subscribe' || location.pathname === '/org/login'

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchQuery.trim().toLowerCase()
    if (!q) return
    const keywords: [string, string][] = [
      ['terminal', '/terminals'],
      ['service', '/services'],
      ['contact', '/contact'],
      ['subscribe', '/subscribe'],
      ['organization', '/subscribe'],
      ['plan', '/subscribe'],
    ]
    for (const [kw, path] of keywords) {
      if (q.includes(kw)) { navigate(path); setMenuOpen(false); return }
    }
    navigate(`/?search=${encodeURIComponent(searchQuery.trim())}`)
    setMenuOpen(false)
  }

  const close = () => setMenuOpen(false)

  return (
    <header className="header">
      <div className="top-bar">
        <div className="top-bar-inner">
          <form className="top-bar-search" onSubmit={handleSearch}>
            <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </form>
          <div className="top-bar-contact">
            <a href={`mailto:${contact.emails[0]}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              <span>{contact.emails[0]}</span>
            </a>
            <a href={`tel:${contact.phones[0].replace(/[^0-9+]/g, '')}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              <span>{contact.phones[0]}</span>
            </a>
          </div>
        </div>
      </div>

      <nav className="nav-container">
        <NavLink to="/" className="logo" onClick={close}>
          <img src={logoImg} alt="Mondford Transport" className="logo-img" />
          <span className="logo-text">Mondford Transport</span>
        </NavLink>

        {/* Mobile drawer — clicking backdrop (::before) closes it */}
        <div className={`nav-links ${menuOpen ? 'open' : ''}`} onClick={e => { if (e.target === e.currentTarget) close() }}>
          <div className="nav-links-inner">
            {NAV_ITEMS.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => {
                if (label === 'For Organizations') return isOrgActive ? 'nav-link active' : 'nav-link'
                return isActive ? 'nav-link active' : 'nav-link'
              }} onClick={close}>
                {label}
              </NavLink>
            ))}
          </div>
        </div>

        <button className={`menu-btn ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
          <span className="menu-icon">
            <span className="menu-line menu-line-1" />
            <span className="menu-line menu-line-2" />
            <span className="menu-line menu-line-3" />
          </span>
        </button>
      </nav>
    </header>
  )
}

export default Header
