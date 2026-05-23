import { useEffect, useState, useRef } from 'react'
import { collection, getDocs, addDoc, deleteDoc, doc, updateDoc, Timestamp } from 'firebase/firestore'
import { db, auth } from '../../firebase'
import { getCities, logActivity } from '../../services/firestore'
import { seedTerminals } from '../../services/seedTerminals'

interface Terminal {
  id: string
  name: string
  city: string
  address: string
  phone: string
  isActive?: boolean
}

function TerminalsPage() {
  const [terminals, setTerminals] = useState<Terminal[]>([])
  const [cities, setCities] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Terminal | null>(null)
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [seeding, setSeeding] = useState(false)

  const fetchCities = async () => {
    try {
      const snap = await getCities()
      const names = snap.docs.map(d => d.data().name as string).filter(Boolean)
      if (names.length) setCities(names)
    } catch {}
  }

  const fetchTerminals = async () => {
    setLoading(true)
    try {
      const snap = await getDocs(collection(db, 'terminals'))
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as Terminal))
      data.sort((a, b) => a.city.localeCompare(b.city))
      setTerminals(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const fetchedRef = useRef(false)
  useEffect(() => {
    if (fetchedRef.current) return
    fetchedRef.current = true
    fetchCities()
    fetchTerminals()
  }, [])

  const resetForm = () => {
    setName('')
    setCity('')
    setAddress('')
    setPhone('')
    setEditing(null)
    setShowForm(false)
    setMessage('')
  }

  const handleEdit = (t: Terminal) => {
    setName(t.name)
    setCity(t.city)
    setAddress(t.address)
    setPhone(t.phone)
    setEditing(t)
    setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !city || !address) {
      setMessage('Please fill in required fields.')
      return
    }
    setSaving(true)
    setMessage('')
    try {
      if (editing) {
        await updateDoc(doc(db, 'terminals', editing.id), { name, city, address, phone })
        await logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Update Terminal', details: `Updated terminal ${editing.id}: ${name}` }).catch(() => {})
      } else {
        await addDoc(collection(db, 'terminals'), { name, city, address, phone, isActive: true, createdAt: Timestamp.now() })
        await logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Create Terminal', details: `Created terminal: ${name}` }).catch(() => {})
      }
      resetForm()
      fetchTerminals()
    } catch (err: any) {
      setMessage(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this terminal?')) return
    try {
      await deleteDoc(doc(db, 'terminals', id))
      await logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Delete Terminal', details: `Deleted terminal: ${id}` }).catch(() => {})
      fetchTerminals()
    } catch (err: any) {
      alert(err.message)
    }
  }

  const handleToggleActive = async (t: Terminal) => {
    const newStatus = !(t.isActive ?? true)
    if (!window.confirm(`Are you sure you want to ${newStatus ? 'activate' : 'deactivate'} this terminal?`)) return
    try {
      await updateDoc(doc(db, 'terminals', t.id), { isActive: newStatus })
      await logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: newStatus ? 'Activate Terminal' : 'Deactivate Terminal', details: `${newStatus ? 'Activated' : 'Deactivated'} terminal: ${t.name}` }).catch(() => {})
      fetchTerminals()
    } catch (err: any) {
      alert(err.message)
    }
  }

  const handleSeed = async () => {
    setSeeding(true)
    setMessage('')
    try {
      const result = await seedTerminals()
      setMessage(`Seeding complete! ${result.added} added, ${result.skipped} already existed.`)
      fetchTerminals()
    } catch (err: any) {
      setMessage(err.message || 'Failed to seed terminals.')
    } finally {
      setSeeding(false)
    }
  }

  return (
    <div className="terminals-page-admin">
      <div className="admin-page-header">
        <p className="admin-page-desc">Manage bus terminals and stations.</p>
        {!showForm && (
          <button className="admin-add-btn" onClick={() => setShowForm(true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path d="M12 5v14m-7-7h14" />
            </svg>
            Add Terminal
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="admin-route-form">
          <h3>{editing ? 'Edit Terminal' : 'New Terminal'}</h3>
          {message && <div className="admin-form-msg">{message}</div>}
          <div className="admin-form-row">
            <div className="admin-form-group">
              <label>Name *</label>
              <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Circle Main Terminal" required />
            </div>
            <div className="admin-form-group">
              <label>City *</label>
              <select value={city} onChange={e => setCity(e.target.value)} required>
                <option value="">Select city</option>
                {cities.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="admin-form-group">
            <label>Address *</label>
            <input type="text" value={address} onChange={e => setAddress(e.target.value)} placeholder="Full address or landmark" required />
          </div>
          <div className="admin-form-group">
            <label>Phone</label>
            <input type="text" value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. 024 000 0000" />
          </div>
          <div className="admin-form-actions">
            <button type="submit" className="admin-save-btn" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Terminal' : 'Save Terminal'}
            </button>
            <button type="button" className="admin-cancel-btn" onClick={resetForm}>Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="admin-loading" style={{ minHeight: 200 }}><div className="spinner" /></div>
      ) : terminals.length === 0 ? (
        <div className="admin-empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48" style={{ color: 'var(--gray-300)', marginBottom: 12 }}>
            <path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <p>No terminals yet. Click "Add Terminal" to create one or seed from preset list.</p>
          <button className="admin-btn admin-btn-primary" style={{ marginTop: 16 }} onClick={handleSeed} disabled={seeding}>
            {seeding ? 'Seeding...' : 'Seed 8 Preset Terminals'}
          </button>
        </div>
      ) : (
        <div className="admin-table-card">
          <h2>All Terminals ({terminals.length})</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>City</th>
                  <th>Address</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {terminals.map(t => (
                  <tr key={t.id}>
                    <td data-label="Name"><span className="admin-cell-name">{t.name}</span></td>
                    <td data-label="City">{t.city}</td>
                    <td data-label="Address" className="admin-cell-sub">{t.address}</td>
                    <td data-label="Phone">{t.phone || '—'}</td>
                    <td data-label="Status">
                      <span className="admin-status-badge" style={{
                        background: (t.isActive ?? true) ? '#d1fae5' : '#fee2e2',
                        color: (t.isActive ?? true) ? '#065f46' : '#991b1b'
                      }}>
                        {(t.isActive ?? true) ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <div className="admin-row-actions">
                        <button className="admin-action-edit" onClick={() => handleEdit(t)}>Edit</button>
                        <button className="admin-action-edit" onClick={() => handleToggleActive(t)} style={{ color: (t.isActive ?? true) ? '#ea580c' : '#16a34a' }}>
                          {(t.isActive ?? true) ? 'Deactivate' : 'Activate'}
                        </button>
                        <button className="admin-action-delete" onClick={() => handleDelete(t.id)}>Delete</button>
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

export default TerminalsPage
