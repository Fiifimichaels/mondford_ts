import { useEffect, useState } from 'react'
import { collection, getDocs, addDoc, deleteDoc, doc, updateDoc, Timestamp } from 'firebase/firestore'
import { db, auth } from '../../firebase'
import { logActivity } from '../../services/firestore'

interface Route {
  id: string
  from: string
  to: string
  departureTime: string
  arrivalTime: string
  price: number
  busType: string
  availableSeats: number
  operatingDays: string[]
  isActive?: boolean
  samePrice?: boolean
  returnDepartureTime?: string
  returnArrivalTime?: string
  returnOperatingDays?: string[]
}

interface City {
  id: string
  name: string
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function RoutesPage() {
  const [routes, setRoutes] = useState<Route[]>([])
  const [cities, setCities] = useState<City[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Route | null>(null)

  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [departureTime, setDepartureTime] = useState('')
  const [arrivalTime, setArrivalTime] = useState('')
  const [price, setPrice] = useState('')
  const [busType, setBusType] = useState('')
  const [availableSeats, setAvailableSeats] = useState('')
  const [operatingDays, setOperatingDays] = useState<string[]>([])

  const [samePrice, setSamePrice] = useState(true)
  const [returnDepartureTime, setReturnDepartureTime] = useState('')
  const [returnArrivalTime, setReturnArrivalTime] = useState('')
  const [returnOperatingDays, setReturnOperatingDays] = useState<string[]>([])

  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const fetchData = async () => {
    try {
      const [routeSnap, citySnap] = await Promise.all([
        getDocs(collection(db, 'routes')),
        getDocs(collection(db, 'cities')),
      ])
      const routeData = routeSnap.docs.map(d => ({ id: d.id, ...d.data() } as Route))
      routeData.sort((a, b) => a.from.localeCompare(b.from))
      setRoutes(routeData)
      const cityData = citySnap.docs.map(d => ({ id: d.id, ...d.data() } as City))
      cityData.sort((a, b) => a.name.localeCompare(b.name))
      setCities(cityData)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [])

  const toggleDay = (days: string[], setDays: (d: string[]) => void) => (day: string) => {
    setDays(days.includes(day) ? days.filter(d => d !== day) : [...days, day])
  }

  const resetForm = () => {
    setFrom('')
    setTo('')
    setDepartureTime('')
    setArrivalTime('')
    setPrice('')
    setBusType('')
    setAvailableSeats('')
    setOperatingDays([])
    setSamePrice(true)
    setReturnDepartureTime('')
    setReturnArrivalTime('')
    setReturnOperatingDays([])
    setEditing(null)
    setShowForm(false)
    setMessage('')
  }

  const handleEdit = (r: Route) => {
    setFrom(r.from)
    setTo(r.to)
    setDepartureTime(r.departureTime || '')
    setArrivalTime(r.arrivalTime || '')
    setPrice(String(r.price))
    setBusType(r.busType)
    setAvailableSeats(String(r.availableSeats || ''))
    setOperatingDays(r.operatingDays || [])
    setSamePrice(r.samePrice ?? true)
    setReturnDepartureTime(r.returnDepartureTime || '')
    setReturnArrivalTime(r.returnArrivalTime || '')
    setReturnOperatingDays(r.returnOperatingDays || [])
    setEditing(r)
    setShowForm(true)
    setMessage('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!from || !to || !departureTime || !arrivalTime || !price || !busType || !availableSeats) {
      setMessage('Please fill in all fields.')
      return
    }
    if (from === to) {
      setMessage('Origin and destination must be different.')
      return
    }
    if (operatingDays.length === 0) {
      setMessage('Select at least one operating day.')
      return
    }
    setSaving(true)
    setMessage('')
    const data: Record<string, any> = {
      from, to, departureTime, arrivalTime,
      price: Number(price), busType,
      availableSeats: Number(availableSeats),
      operatingDays,
      samePrice,
    }
    if (returnDepartureTime) data.returnDepartureTime = returnDepartureTime
    if (returnArrivalTime) data.returnArrivalTime = returnArrivalTime
    if (returnOperatingDays.length) data.returnOperatingDays = returnOperatingDays
    try {
      if (editing) {
        await updateDoc(doc(db, 'routes', editing.id), data)
        logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Update Route', details: `${data.from} → ${data.to}` }).catch(() => {})
      } else {
        await addDoc(collection(db, 'routes'), { ...data, isActive: true, createdAt: Timestamp.now() })
        logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Create Route', details: `${data.from} → ${data.to}` }).catch(() => {})
      }
      resetForm()
      fetchData()
    } catch (err: any) {
      setMessage(err.message || 'Failed to save route.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this route?')) return
    try {
      await deleteDoc(doc(db, 'routes', id))
      const route = routes.find(r => r.id === id)
      logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Delete Route', details: route ? `${route.from} → ${route.to}` : id }).catch(() => {})
      fetchData()
    } catch (err: any) {
      alert(err.message)
    }
  }

  const handleToggleActive = async (r: Route) => {
    const newStatus = !(r.isActive ?? true)
    if (!window.confirm(`Are you sure you want to ${newStatus ? 'activate' : 'deactivate'} this route?`)) return
    try {
      await updateDoc(doc(db, 'routes', r.id), { isActive: newStatus })
      logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: newStatus ? 'Activate Route' : 'Deactivate Route', details: `${r.from} → ${r.to}` }).catch(() => {})
      fetchData()
    } catch (err: any) {
      alert(err.message)
    }
  }

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading routes...</p></div>
  }

  return (
    <div className="routes-page">
      <div className="admin-page-header">
        <p className="admin-page-desc">Manage destinations, departure cities, pricing, and operating days.</p>
        {!showForm && (
          <button className="admin-add-btn" onClick={() => { resetForm(); setShowForm(true) }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path d="M12 5v14m-7-7h14" />
            </svg>
            Add Route
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="admin-route-form">
          <h3>{editing ? 'Edit Route' : 'New Route'}</h3>
          {message && <div className="admin-form-msg">{message}</div>}

          <div className="admin-form-row">
            <div className="admin-form-group">
              <label>Origin</label>
              <select value={from} onChange={e => setFrom(e.target.value)} required>
                <option value="">Select city</option>
                {cities.filter(c => c.name !== to).map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                {cities.length === 0 && <option disabled>No cities — add cities first</option>}
              </select>
            </div>
            <div className="admin-form-group">
              <label>Destination</label>
              <select value={to} onChange={e => setTo(e.target.value)} required>
                <option value="">Select city</option>
                {cities.filter(c => c.name !== from).map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                {cities.length === 0 && <option disabled>No cities — add cities first</option>}
              </select>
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
              <label>Price (GH₵)</label>
              <input type="number" min="1" step="0.5" value={price} onChange={e => setPrice(e.target.value)} required />
            </div>
            <div className="admin-form-group">
              <label>Bus Type</label>
              <select value={busType} onChange={e => setBusType(e.target.value)} required>
                <option value="">Select type</option>
                <option value="Standard">Standard</option>
                <option value="Executive">Executive</option>
                <option value="VIP">VIP</option>
                <option value="Mini-bus">Mini-bus</option>
              </select>
            </div>
          </div>

          <div className="admin-form-row">
            <div className="admin-form-group">
              <label>Available Seats</label>
              <input type="number" min="1" max="60" value={availableSeats} onChange={e => setAvailableSeats(e.target.value)} required />
            </div>
            <div className="admin-form-group">
              <label>Operating Days</label>
              <div className="days-checkboxes">
                {DAYS.map(day => (
                  <label key={day} className={`day-checkbox ${operatingDays.includes(day) ? 'checked' : ''}`}>
                    <input type="checkbox" checked={operatingDays.includes(day)} onChange={() => toggleDay(operatingDays, setOperatingDays)(day)} />
                    {day}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="admin-form-divider">
            <h4>Return Trip Details</h4>
          </div>

          <div className="admin-form-group">
            <label className="same-price-label">
              <input type="checkbox" checked={samePrice} onChange={e => setSamePrice(e.target.checked)} />
              <span>Same price for return trip ({to || 'destination'} → {from || 'origin'})</span>
            </label>
          </div>

          <div className="admin-form-row">
            <div className="admin-form-group">
              <label>Return Departure Time</label>
              <input type="time" value={returnDepartureTime} onChange={e => setReturnDepartureTime(e.target.value)} />
            </div>
            <div className="admin-form-group">
              <label>Return Arrival Time</label>
              <input type="time" value={returnArrivalTime} onChange={e => setReturnArrivalTime(e.target.value)} />
            </div>
          </div>

          <div className="admin-form-group">
            <label>Return Operating Days</label>
            <div className="days-checkboxes">
              {DAYS.map(day => (
                <label key={day} className={`day-checkbox ${returnOperatingDays.includes(day) ? 'checked' : ''}`}>
                  <input type="checkbox" checked={returnOperatingDays.includes(day)} onChange={() => toggleDay(returnOperatingDays, setReturnOperatingDays)(day)} />
                  {day}
                </label>
              ))}
            </div>
          </div>

          <div className="admin-form-actions">
            <button type="submit" className="admin-save-btn" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Route' : 'Save Route'}
            </button>
            <button type="button" className="admin-cancel-btn" onClick={resetForm}>Cancel</button>
          </div>
        </form>
      )}

      {routes.length === 0 ? (
        <div className="admin-empty-state">
          <p>No routes yet. Click "Add Route" to create one.</p>
        </div>
      ) : (
        <div className="admin-table-card">
          <h2>All Routes ({routes.length})</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Route</th>
                  <th>Departure</th>
                  <th>Arrival</th>
                  <th>Days</th>
                  <th>Return</th>
                  <th>Return Days</th>
                  <th>Price</th>
                  <th>Seats</th>
                  <th>Bus</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {routes.map(r => (
                    <tr key={r.id}>
                    <td data-label="Route"><span className="admin-cell-name">{r.from} → {r.to}</span></td>
                    <td data-label="Departure" className="admin-cell-time">{r.departureTime || '—'}</td>
                    <td data-label="Arrival" className="admin-cell-time">{r.arrivalTime || '—'}</td>
                    <td data-label="Days">
                      <div className="days-mini">
                        {DAYS.map(d => (
                          <span key={d} className={`day-dot ${r.operatingDays?.includes(d) ? 'active' : ''}`}>{d.charAt(0)}</span>
                        ))}
                      </div>
                    </td>
                    <td data-label="Return" className="admin-cell-time">
                      {r.returnDepartureTime || r.returnArrivalTime
                        ? `${r.returnDepartureTime || '—'} – ${r.returnArrivalTime || '—'}`
                        : '—'}
                    </td>
                    <td data-label="Return Days">
                      {r.returnOperatingDays?.length ? (
                        <div className="days-mini">
                          {DAYS.map(d => (
                            <span key={d} className={`day-dot ${r.returnOperatingDays?.includes(d) ? 'active' : ''}`}>{d.charAt(0)}</span>
                          ))}
                        </div>
                      ) : '—'}
                    </td>
                    <td data-label="Price" className="admin-cell-price">
                      GH₵ {r.price}
                      {r.samePrice && <span className="admin-cell-sub" style={{ display: 'block' }}>same for return</span>}
                    </td>
                    <td data-label="Seats">{r.availableSeats ?? '—'}</td>
                    <td data-label="Bus"><span className="admin-bus-badge">{r.busType}</span></td>
                    <td data-label="Status">
                      <span className="admin-status-badge" style={{
                        background: (r.isActive ?? true) ? '#d1fae5' : '#fee2e2',
                        color: (r.isActive ?? true) ? '#065f46' : '#991b1b'
                      }}>
                        {(r.isActive ?? true) ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <div className="admin-row-actions">
                        <button className="admin-action-edit" onClick={() => handleEdit(r)}>Edit</button>
                        <button className="admin-action-edit" onClick={() => handleToggleActive(r)} style={{ color: (r.isActive ?? true) ? '#ea580c' : '#16a34a' }}>
                          {(r.isActive ?? true) ? 'Deactivate' : 'Activate'}
                        </button>
                        <button className="admin-action-delete" onClick={() => handleDelete(r.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default RoutesPage
