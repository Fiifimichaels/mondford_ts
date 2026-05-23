import { useState, useEffect, useRef } from 'react'
import { getTerminals, snapshotToArray, type TerminalData } from '../services/firestore'
import heroBg from '../assets/hero.jpg'
import SEO from '../components/SEO'

const CACHE_KEY = 'mondford_terminals'
const CACHE_AGE = 10 * 60 * 1000 // 10 minutes

function getCached() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const { data, time } = JSON.parse(raw)
    if (Date.now() - time > CACHE_AGE) return null
    return data as (TerminalData & { id: string })[]
  } catch { return null }
}

function setCached(data: (TerminalData & { id: string })[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ data, time: Date.now() }))
  } catch { /* quota exceeded — ignore */ }
}

function TerminalsPage() {
  const cached = getCached()
  const [terminals, setTerminals] = useState<(TerminalData & { id: string })[]>(cached ?? [])
  const [search, setSearch] = useState('')
  const fetched = useRef(false)

  useEffect(() => {
    if (fetched.current) return
    fetched.current = true

    const load = async () => {
      try {
        const snap = await getTerminals()
        const all = snapshotToArray<TerminalData>(snap)
        const active = all.filter(t => t.isActive !== false)
        setTerminals(active)
        setCached(active)
      } catch (err) {
        console.error('[TerminalsPage] Failed to load terminals:', err)
      }
    }

    load()
  }, [])

  const displayTerminals = terminals

  const filtered = search
    ? displayTerminals.filter(
        t => t.city.toLowerCase().includes(search.toLowerCase()) ||
             t.name.toLowerCase().includes(search.toLowerCase())
      )
    : displayTerminals

  return (
    <>
      <SEO title="Bus Terminals in Ghana" description="Find Mondford Transport terminals across Ghana. Browse terminal locations, addresses, and contact info for Accra, Kumasi, Takoradi, Tamale, Cape Coast and more." path="/terminals" />
      <div className="page-wrapper">
      <section className="page-hero" style={{
        background: `linear-gradient(135deg, rgba(0,143,55,.55), rgba(0,120,46,.65), rgba(0,107,40,.7)), url(${heroBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}>
        <div className="page-hero-overlay" />
        <div className="page-hero-content">
          <h1>Our Terminals</h1>
          <p>Find a terminal near you — we operate across all major cities in Ghana</p>
        </div>
      </section>

      <section className="terminals-section">
        <div className="terminals-container">
          <div className="search-bar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="text"
              placeholder="Search by city or terminal name..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <div className="terminals-grid">
            {filtered.map(t => (
              <div key={t.id} className="terminal-card">
                <div className="terminal-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </div>
                <div className="terminal-city">{t.city}</div>
                <h3>{t.name}</h3>
                <div className="terminal-detail">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                  <span>{t.address}</span>
                </div>
                <div className="terminal-detail">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>{t.phone}</span>
                </div>
              </div>
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="no-results">
              <p>No terminals found matching "{search}"</p>
            </div>
          )}
        </div>
      </section>
    </div>
    </>
  )
}

export default TerminalsPage
