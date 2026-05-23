import { useEffect, useState } from 'react'
import { collection, getDocs, doc, updateDoc, deleteDoc, query, orderBy, limit } from 'firebase/firestore'
import { db, auth } from '../../firebase'
import { logActivity } from '../../services/firestore'

interface Booking {
  id: string
  from: string
  to: string
  date: string
  passengerName: string
  email: string
  phone: string
  status: string
  price?: number
  departureTime?: string
  seatNumber?: string
  paymentStatus?: string
}

function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  const fetchBookings = async () => {
    try {
      // Optimize by fetching the latest 200 bookings and sorting them at the database level
      const q = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(200))
      const snap = await getDocs(q)
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as Booking))
      setBookings(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchBookings() }, [])

  const handleStatusChange = async (id: string, status: string, paymentStatus?: string) => {
    try {
      const updateData: any = { status }
      if (paymentStatus) updateData.paymentStatus = paymentStatus
      await updateDoc(doc(db, 'bookings', id), updateData)
      await logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Update Booking', details: `Updated booking ${id}: status=${updateData.status}, payment=${updateData.paymentStatus}` }).catch(() => {})
      fetchBookings()
    } catch (err: any) {
      alert(err.message)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this booking permanentlly?')) return
    try {
      await deleteDoc(doc(db, 'bookings', id))
      fetchBookings()
    } catch (err: any) {
      alert(err.message)
    }
  }

  const filtered = filter === 'all' ? bookings : bookings.filter(b => b.status === filter)

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading bookings...</p></div>
  }

  return (
    <div className="bookings-page">
      <div className="admin-page-header">
        <p className="admin-page-desc">View and manage all passenger bookings. Manually approve or remove records as needed.</p>
        <div className="admin-filter-group">
          {['all', 'pending', 'confirmed', 'cancelled'].map(f => (
            <button
              key={f}
              className={`admin-filter-btn ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
              <span className="admin-filter-count">
                {f === 'all' ? bookings.length : bookings.filter(b => b.status === f).length}
              </span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="admin-empty-state"><p>No bookings found.</p></div>
      ) : (
        <div className="admin-table-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px' }}>
            <h2 style={{ margin: 0 }}>{filter === 'all' ? 'All' : filter.charAt(0).toUpperCase() + filter.slice(1)} Bookings ({filtered.length})</h2>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Passenger</th>
                  <th>Contact</th>
                  <th>Route</th>
                  <th>Date & Time</th>
                  <th>Seat Details</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(b => (
                  <tr key={b.id}>
                    <td data-label="Passenger"><span className="admin-cell-name">{b.passengerName}</span></td>
                    <td data-label="Contact">
                      <div className="admin-cell-sub">{b.email}</div>
                      <div className="admin-cell-sub">{b.phone}</div>
                    </td>
                    <td data-label="Route"><span className="admin-route">{b.from} → {b.to}</span></td>
                    <td data-label="Date & Time">
                      <div className="admin-cell-sub">{b.date ? new Date(b.date).toLocaleDateString() : '—'}</div>
                      <div className="admin-cell-sub" style={{ fontWeight: 600, color: '#475569' }}>{b.departureTime || '—'}</div>
                    </td>
                    <td data-label="Seat Details">
                      <div className="admin-cell-sub">Seat: <strong>{b.seatNumber || 'None'}</strong></div>
                      <div className="admin-cell-sub">Pay: <span style={{ color: b.paymentStatus === 'paid' ? 'var(--green)' : '#d97706', fontWeight: 600 }}>{b.paymentStatus === 'paid' ? 'Paid' : 'Pending'}</span></div>
                    </td>
                    <td data-label="Status">
                      <span className={`admin-status admin-status-${b.status}`}>{b.status}</span>
                    </td>
                    <td data-label="Action">
                      <div className="admin-row-actions" style={{ justifyContent: 'flex-end' }}>
                        {b.status === 'pending' && (
                          <button className="admin-action-edit" onClick={() => handleStatusChange(b.id, 'confirmed', 'paid')}>Approve</button>
                        )}
                        {b.status !== 'cancelled' && (
                          <button className="admin-action-delete" onClick={() => handleStatusChange(b.id, 'cancelled')}>Cancel</button>
                        )}
                        <button className="admin-action-delete" style={{ background: '#fee2e2', color: '#991b1b' }} onClick={() => handleDelete(b.id)}>Delete</button>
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

export default BookingsPage
