import { useEffect, useState } from 'react'
import { collection, getDocs, addDoc, deleteDoc, doc, updateDoc, Timestamp } from 'firebase/firestore'
import { db, auth } from '../../firebase'
import { logActivity } from '../../services/firestore'
import { seedCities } from '../../services/seedCities'

interface City {
  id: string
  name: string
  isActive?: boolean
}

function CitiesPage() {
  const [cities, setCities] = useState<City[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<City | null>(null)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [seeding, setSeeding] = useState(false)

  const fetchCities = async () => {
    try {
      const snap = await getDocs(collection(db, 'cities'))
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as City))
      data.sort((a, b) => a.name.localeCompare(b.name))
      setCities(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchCities() }, [])

  const resetForm = () => {
    setName('')
    setEditing(null)
    setShowForm(false)
    setMessage('')
  }

  const handleEdit = (c: City) => {
    setName(c.name)
    setEditing(c)
    setShowForm(true)
    setMessage('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setMessage('City name is required.')
      return
    }
    if (cities.some(c => c.name.toLowerCase() === name.trim().toLowerCase() && c.id !== editing?.id)) {
      setMessage('This city already exists.')
      return
    }
    setSaving(true)
    setMessage('')
    try {
      if (editing) {
        await updateDoc(doc(db, 'cities', editing.id), { name: name.trim() })
        await logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Update City', details: `Updated city ${editing.id}: ${name.trim()}` }).catch(() => {})
      } else {
        await addDoc(collection(db, 'cities'), { name: name.trim(), isActive: true, createdAt: Timestamp.now() })
        await logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Create City', details: `Created city: ${name.trim()}` }).catch(() => {})
      }
      resetForm()
      fetchCities()
    } catch (err: any) {
      setMessage(err.message || 'Failed to save city.')
    } finally {
      setSaving(false)
    }
  }

  const handleSeed = async () => {
    setSeeding(true)
    setMessage('')
    try {
      const result = await seedCities()
      setMessage(`Cities seeded! ${result.added} added, ${result.skipped} already existed.`)
      fetchCities()
    } catch (err: any) {
      setMessage(err.message || 'Failed to seed cities.')
    } finally {
      setSeeding(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this city?')) return
    try {
      await deleteDoc(doc(db, 'cities', id))
      await logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Delete City', details: `Deleted city: ${id}` }).catch(() => {})
      fetchCities()
    } catch (err: any) {
      alert(err.message)
    }
  }

  const handleToggleActive = async (c: City) => {
    const newStatus = !(c.isActive ?? true)
    if (!window.confirm(`Are you sure you want to ${newStatus ? 'activate' : 'deactivate'} this city?`)) return
    try {
      await updateDoc(doc(db, 'cities', c.id), { isActive: newStatus })
      await logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: newStatus ? 'Activate City' : 'Deactivate City', details: `${newStatus ? 'Activated' : 'Deactivated'} city: ${c.name}` }).catch(() => {})
      fetchCities()
    } catch (err: any) {
      alert(err.message)
    }
  }

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading cities...</p></div>
  }

  return (
    <div className="cities-page">
      <div className="admin-page-header">
        <p className="admin-page-desc">Add, edit, or remove cities used for routes and schedules.</p>
        {!showForm && (
          <button className="admin-add-btn" onClick={() => { resetForm(); setShowForm(true) }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path d="M12 5v14m-7-7h14" />
            </svg>
            Add City
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="admin-route-form">
          <h3>{editing ? 'Edit City' : 'New City'}</h3>
          {message && <div className="admin-form-msg">{message}</div>}
          <div className="admin-form-group">
            <label>City Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Accra"
              required
            />
          </div>
          <div className="admin-form-actions">
            <button type="submit" className="admin-save-btn" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update City' : 'Save City'}
            </button>
            <button type="button" className="admin-cancel-btn" onClick={resetForm}>Cancel</button>
          </div>
        </form>
      )}

      {cities.length === 0 ? (
        <div className="admin-empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48" style={{ color: 'var(--gray-300)', marginBottom: 12 }}>
            <path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <p>No cities yet. Click "Add City" to create one or seed from preset list.</p>
          <button className="admin-btn admin-btn-primary" style={{ marginTop: 16 }} onClick={handleSeed} disabled={seeding}>
            {seeding ? 'Seeding...' : 'Seed 15 Cities'}
          </button>
        </div>
      ) : (
        <div className="admin-table-card">
          <h2>All Cities ({cities.length})</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>City</th>
                  <th>Status</th>
                  <th style={{ width: 230 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {cities.map(c => (
                  <tr key={c.id}>
                    <td data-label="City"><span className="admin-cell-name">{c.name}</span></td>
                    <td data-label="Status">
                      <span className="admin-status-badge" style={{
                        background: (c.isActive ?? true) ? '#d1fae5' : '#fee2e2',
                        color: (c.isActive ?? true) ? '#065f46' : '#991b1b'
                      }}>
                        {(c.isActive ?? true) ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <div className="admin-row-actions">
                        <button className="admin-action-edit" onClick={() => handleEdit(c)}>Edit</button>
                        <button className="admin-action-edit" onClick={() => handleToggleActive(c)} style={{ color: (c.isActive ?? true) ? '#ea580c' : '#16a34a' }}>
                          {(c.isActive ?? true) ? 'Deactivate' : 'Activate'}
                        </button>
                        <button className="admin-action-delete" onClick={() => handleDelete(c.id)}>Delete</button>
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

export default CitiesPage
