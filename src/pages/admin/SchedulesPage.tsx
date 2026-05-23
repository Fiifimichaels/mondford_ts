import { useEffect, useState } from 'react'
import { collection, getDocs, addDoc, deleteDoc, doc, Timestamp } from 'firebase/firestore'
import { db, auth } from '../../firebase'
import { getRoutes, logActivity } from '../../services/firestore'

interface Route {
  id: string
  from: string
  to: string
}

interface Schedule {
  id: string
  routeId: string
  from: string
  to: string
  date: string
  departureTime: string
  arrivalTime: string
  availableSeats: number
}

interface Booking {
  from: string
  to: string
  date: string
  departureTime?: string
  status: string
  seats?: number
}

function SchedulesPage() {
  const [routes, setRoutes] = useState<Route[]>([])
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [routeId, setRouteId] = useState('')
  const [date, setDate] = useState('')
  const [departureTime, setDepartureTime] = useState('')
  const [arrivalTime, setArrivalTime] = useState('')
  const [availableSeats, setAvailableSeats] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const selectedRoute = routes.find(r => r.id === routeId)

  const fetchData = async () => {
    try {
      const [routeSnap, schedSnap, bookSnap] = await Promise.all([
        getRoutes(),
        getDocs(collection(db, 'schedules')),
        getDocs(collection(db, 'bookings')),
      ])
      setRoutes(routeSnap.docs.map(d => ({ id: d.id, ...d.data() } as Route)))
      const scheds = schedSnap.docs.map(d => ({ id: d.id, ...d.data() } as Schedule))
      scheds.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date)
        return a.departureTime.localeCompare(b.departureTime)
      })
      setSchedules(scheds)
      setBookings(bookSnap.docs.map(d => d.data() as Booking))
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [])

  const getReservedSeats = (s: Schedule) => {
    return bookings
      .filter(b =>
        b.status === 'confirmed' &&
        b.from === s.from &&
        b.to === s.to &&
        b.date === s.date &&
        b.departureTime === s.departureTime
      )
      .reduce((sum, b) => sum + (b.seats || 1), 0)
  }

  const resetForm = () => {
    setRouteId('')
    setDate('')
    setDepartureTime('')
    setArrivalTime('')
    setAvailableSeats('')
    setShowForm(false)
    setMessage('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!routeId || !date || !departureTime || !arrivalTime || !availableSeats) {
      setMessage('Please fill in all fields.')
      return
    }
    if (!selectedRoute) {
      setMessage('Invalid route selected.')
      return
    }
    setSaving(true)
    setMessage('')
    try {
      await addDoc(collection(db, 'schedules'), {
        routeId,
        from: selectedRoute.from,
        to: selectedRoute.to,
        date,
        departureTime,
        arrivalTime,
        availableSeats: Number(availableSeats),
        createdAt: Timestamp.now(),
      })
      logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Create Schedule', details: `${selectedRoute.from} → ${selectedRoute.to} on ${date} at ${departureTime}` }).catch(() => {})
      resetForm()
      fetchData()
    } catch (err: any) {
      setMessage(err.message || 'Failed to save schedule.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this schedule?')) return
    try {
      await deleteDoc(doc(db, 'schedules', id))
      const schedule = schedules.find(s => s.id === id)
      logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Delete Schedule', details: schedule ? `${schedule.from} → ${schedule.to} on ${schedule.date}` : id }).catch(() => {})
      fetchData()
    } catch (err: any) {
      alert(err.message)
    }
  }

  const today = new Date().toISOString().split('T')[0]

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading schedules...</p></div>
  }

  return (
    <div className="schedules-page">
      <div className="admin-page-header">
        <p className="admin-page-desc">Manage departure dates, times, and seat availability.</p>
        {!showForm && (
          <button className="admin-add-btn" onClick={() => setShowForm(true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path d="M12 5v14m-7-7h14" />
            </svg>
            Add Schedule
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="admin-route-form">
          <h3>New Schedule</h3>
          {message && <div className="admin-form-msg">{message}</div>}
          <div className="admin-form-row">
            <div className="admin-form-group">
              <label>Route</label>
              <select value={routeId} onChange={e => setRouteId(e.target.value)} required>
                <option value="">Select route</option>
                {routes.map(r => (
                  <option key={r.id} value={r.id}>{r.from} → {r.to}</option>
                ))}
                {routes.length === 0 && <option disabled>No routes — add routes first</option>}
              </select>
            </div>
            <div className="admin-form-group">
              <label>Date</label>
              <input type="date" value={date} min={today} onChange={e => setDate(e.target.value)} required />
            </div>
          </div>
          <div className="admin-form-row">
            <div className="admin-form-group">
              <label>Departure Time</label>
              <input type="time" value={departureTime} onChange={e => setDepartureTime(e.target.value)} required />
            </div>
            <div className="admin-form-group">
              <label>Arrival Time</label>
              <input type="time" value={arrivalTime} onChange={e => setArrivalTime(e.target.value)} required />
            </div>
          </div>
          <div className="admin-form-row">
            <div className="admin-form-group">
              <label>Total Seats Available</label>
              <input type="number" min="1" max="60" value={availableSeats} onChange={e => setAvailableSeats(e.target.value)} required />
            </div>
          </div>
          <div className="admin-form-actions">
            <button type="submit" className="admin-save-btn" disabled={saving}>
              {saving ? 'Saving...' : 'Save Schedule'}
            </button>
            <button type="button" className="admin-cancel-btn" onClick={resetForm}>Cancel</button>
          </div>
        </form>
      )}

      {schedules.length === 0 ? (
        <div className="admin-empty-state">
          <p>No schedules yet. Click "Add Schedule" to create one.</p>
        </div>
      ) : (
        <div className="admin-table-card">
          <h2>All Schedules ({schedules.length})</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Route</th>
                  <th>Date</th>
                  <th>Departure</th>
                  <th>Arrival</th>
                  <th>Available</th>
                  <th>Reserved</th>
                  <th>Remaining</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {schedules.map(s => {
                  const reserved = getReservedSeats(s)
                  const remaining = s.availableSeats - reserved
                  return (
                    <tr key={s.id}>
                      <td data-label="Route"><span className="admin-route">{s.from} → {s.to}</span></td>
                      <td data-label="Date">{new Date(s.date).toLocaleDateString()}</td>
                      <td data-label="Departure" className="admin-cell-time">{s.departureTime}</td>
                      <td data-label="Arrival" className="admin-cell-time">{s.arrivalTime}</td>
                      <td data-label="Available">{s.availableSeats}</td>
                      <td data-label="Reserved">
                        <span style={{ fontWeight: 700, color: reserved > 0 ? '#d97706' : 'var(--gray-400)' }}>
                          {reserved}
                        </span>
                      </td>
                      <td data-label="Remaining">
                        <span style={{
                          fontWeight: 700,
                          color: remaining <= 0 ? '#dc2626' : remaining <= 3 ? '#d97706' : 'var(--green)'
                        }}>
                          {remaining}
                        </span>
                      </td>
                      <td data-label="Actions">
                        <div className="admin-row-actions">
                          <button className="admin-action-delete" onClick={() => handleDelete(s.id)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default SchedulesPage
