import { useEffect, useState } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import { db } from '../../firebase'

function Overview() {
  const [stats, setStats] = useState({ bookings: 0, pending: 0, confirmed: 0, cancelled: 0, routes: 0, cities: 0, contacts: 0, organizations: 0, employees: 0 })
  const [recent, setRecent] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => { if (!cancelled) setLoading(false) }, 8000)

    const load = async () => {
      try {
        const [bookSnap, routeSnap, citySnap, contactSnap, orgSnap, empSnap] = await Promise.all([
          getDocs(collection(db, 'bookings')),
          getDocs(collection(db, 'routes')),
          getDocs(collection(db, 'cities')),
          getDocs(collection(db, 'contacts')),
          getDocs(collection(db, 'organizations')),
          getDocs(collection(db, 'employees')),
        ])
        if (cancelled) return
        const bookings = bookSnap.docs.map(d => ({ id: d.id, ...d.data() }))
        const pending = bookings.filter((b: any) => b.status === 'pending').length
        const confirmed = bookings.filter((b: any) => b.status === 'confirmed').length
        const cancelledB = bookings.filter((b: any) => b.status === 'cancelled').length

        setStats({
          bookings: bookings.length, pending, confirmed, cancelled: cancelledB,
          routes: routeSnap.size, cities: citySnap.size, contacts: contactSnap.size,
          organizations: orgSnap.size, employees: empSnap.size,
        })

        bookings.sort((a: any, b: any) => {
          const ta = a.createdAt?.toMillis?.() || 0
          const tb = b.createdAt?.toMillis?.() || 0
          return tb - ta
        })
        setRecent(bookings.slice(0, 5))
      } catch (err) {
        console.error(err)
      } finally {
        if (!cancelled) setLoading(false)
        clearTimeout(timer)
      }
    }
    load()

    return () => { cancelled = true; clearTimeout(timer) }
  }, [])

  if (loading) {
    return (
      <div className="admin-loading-inline">
        <div className="spinner" />
        <p>Loading dashboard...</p>
      </div>
    )
  }

  const statCards = [
    { label: 'Total Bookings', value: stats.bookings, color: 'var(--green)' },
    { label: 'Pending', value: stats.pending, color: '#d97706' },
    { label: 'Confirmed', value: stats.confirmed, color: '#059669' },
    { label: 'Organizations', value: stats.organizations, color: '#7c3aed' },
    { label: 'Employees', value: stats.employees, color: '#2563eb' },
    { label: 'Routes', value: stats.routes, color: '#0891b2' },
    { label: 'Cities', value: stats.cities, color: '#8b5cf6' },
    { label: 'Contacts', value: stats.contacts, color: '#ec4899' },
  ]

  return (
    <div className="overview-page">
      <div className="overview-stats-grid">
        {statCards.map(s => (
          <div key={s.label} className="overview-stat-card">
            <span className="overview-stat-value" style={{ color: s.color }}>{s.value}</span>
            <span className="overview-stat-label">{s.label}</span>
          </div>
        ))}
      </div>

      <div className="admin-table-card">
        <h2>Recent Bookings</h2>
        {recent.length === 0 ? (
          <p className="admin-empty">No bookings yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Passenger</th>
                  <th>Route</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((b: any) => (
                  <tr key={b.id}>
                    <td>
                      <div className="admin-cell-name">{b.passengerName}</div>
                      <div className="admin-cell-sub">{b.email}</div>
                    </td>
                    <td><span className="admin-route">{b.from} → {b.to}</span></td>
                    <td>{b.date ? new Date(b.date).toLocaleDateString() : '—'}</td>
                    <td>
                      <span className={`admin-status admin-status-${b.status}`}>{b.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default Overview
