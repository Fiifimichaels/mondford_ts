import { useEffect, useState, useRef } from 'react'
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage'
import { storage } from '../../firebase'
import {
  getHireServices, createHireService, updateHireService, deleteHireService,
  getAllSubscriptionPlans, snapshotToArray,
  type HireServiceData, type SubscriptionPlanData
} from '../../services/firestore'

const DEFAULT_FEATURES = ['AC', 'WiFi', 'Restroom', 'Entertainment', 'Reclining Seats', 'USB Charging', 'GPS Tracking', 'Refreshments']

function HireServicesPage() {
  const [services, setServices] = useState<HireServiceData[]>([])
  const [plans, setPlans] = useState<(SubscriptionPlanData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<HireServiceData | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const [title, setTitle] = useState('')
  const [capacity, setCapacity] = useState('')
  const [price, setPrice] = useState('')
  const [priceLabel, setPriceLabel] = useState('per trip')
  const [description, setDescription] = useState('')
  const [features, setFeatures] = useState<string[]>([])
  const [imageUrl, setImageUrl] = useState('')
  const [subscriptionPlanId, setSubscriptionPlanId] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const fetchServices = async () => {
    try {
      const snap = await getHireServices()
      setServices(snapshotToArray<HireServiceData>(snap))
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const fetchPlans = async () => {
    try {
      const data = await getAllSubscriptionPlans()
      data.sort((a, b) => a.durationMonths - b.durationMonths)
      setPlans(data)
    } catch { }
  }

  useEffect(() => { fetchServices(); fetchPlans() }, [])

  const toggleFeature = (f: string) => {
    setFeatures(prev => prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f])
  }

  const handleUpload = async () => {
    const file = fileRef.current?.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const storageRef = ref(storage, `hire-services/${Date.now()}-${file.name}`)
      const snap = await uploadBytes(storageRef, file)
      const url = await getDownloadURL(snap.ref)
      setImageUrl(url)
    } catch {
      alert('Upload failed.')
    } finally {
      setUploading(false)
    }
  }

  const resetForm = () => {
    setTitle('')
    setCapacity('')
    setPrice('')
    setPriceLabel('per trip')
    setDescription('')
    setFeatures([])
    setImageUrl('')
    setSubscriptionPlanId('')
    setEditing(null)
    setShowForm(false)
    setMessage('')
  }

  const handleEdit = (s: HireServiceData) => {
    setTitle(s.title)
    setCapacity(String(s.capacity))
    setPrice(String(s.price))
    setPriceLabel(s.priceLabel || 'per trip')
    setDescription(s.description)
    setFeatures(s.features || [])
    setImageUrl(s.imageUrl || '')
    setSubscriptionPlanId(s.subscriptionPlanId || '')
    setEditing(s)
    setShowForm(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title || !capacity || !price || !description) {
      setMessage('Please fill in all required fields.')
      return
    }
    setSaving(true)
    setMessage('')
    const data = {
      title, capacity: Number(capacity), price: Number(price),
      priceLabel, description, features, imageUrl, isActive: true,
      subscriptionPlanId: subscriptionPlanId || undefined,
    }
    try {
      if (editing) {
        await updateHireService(editing.id!, data)
      } else {
        await createHireService(data)
      }
      resetForm()
      fetchServices()
    } catch (err: any) {
      setMessage(err.message || 'Failed to save.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this hire service?')) return
    try {
      await deleteHireService(id)
      fetchServices()
    } catch {
      alert('Failed to delete.')
    }
  }

  const toggleActive = async (s: HireServiceData) => {
    const newStatus = !(s.isActive ?? true)
    if (!window.confirm(`Are you sure you want to ${newStatus ? 'activate' : 'deactivate'} this hire package?`)) return
    try {
      await updateHireService(s.id!, { isActive: newStatus })
      fetchServices()
    } catch {
      alert('Failed to update.')
    }
  }

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading hire services...</p></div>
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h2 className="admin-page-title">Bus Hire Services</h2>
          <p className="admin-page-desc">Manage bus hire packages, pricing, features, and images.</p>
        </div>
        <div className="admin-page-actions">
          <button className="admin-btn admin-btn-primary" onClick={() => { resetForm(); setShowForm(true) }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path d="M12 5v14m-7-7h14" />
            </svg>
            Add Package
          </button>
        </div>
      </div>

      {message && <div className="admin-error-message">{message}</div>}

      {showForm && (
        <div className="admin-modal-overlay">
          <div className="admin-modal admin-modal-lg">
            <div className="admin-modal-header">
              <h3>{editing ? 'Edit Package' : 'New Bus Hire Package'}</h3>
              <button className="admin-modal-close" onClick={resetForm}>&times;</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="admin-modal-body">
                <div className="admin-form-row">
                  <div className="admin-form-group">
                    <label>Title *</label>
                    <input type="text" className="admin-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Executive Bus Hire" required />
                  </div>
                  <div className="admin-form-group">
                    <label>Capacity (seats) *</label>
                    <input type="number" min="1" className="admin-input" value={capacity} onChange={e => setCapacity(e.target.value)} required />
                  </div>
                </div>
                <div className="admin-form-row">
                  <div className="admin-form-group">
                    <label>Price (GH₵) *</label>
                    <input type="number" min="1" className="admin-input" value={price} onChange={e => setPrice(e.target.value)} required />
                  </div>
                  <div className="admin-form-group">
                    <label>Price Label</label>
                    <select className="admin-input" value={priceLabel} onChange={e => setPriceLabel(e.target.value)}>
                      <option value="per trip">per trip</option>
                      <option value="per day">per day</option>
                      <option value="per hour">per hour</option>
                      <option value="per week">per week</option>
                    </select>
                  </div>
                </div>
                  <div className="admin-form-group">
                    <label>Assign to Plan</label>
                    <select className="admin-input" value={subscriptionPlanId} onChange={e => setSubscriptionPlanId(e.target.value)}>
                      <option value="">Unassigned (available to all)</option>
                      {plans.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="admin-form-group">
                    <label>Description *</label>
                  <textarea className="admin-input" rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe what this package includes..." required />
                </div>
                <div className="admin-form-group">
                  <label>Features</label>
                  <div className="days-checkboxes">
                    {DEFAULT_FEATURES.map(f => (
                      <label key={f} className={`day-checkbox ${features.includes(f) ? 'checked' : ''}`}>
                        <input type="checkbox" checked={features.includes(f)} onChange={() => toggleFeature(f)} />
                        {f}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="admin-form-group">
                  <label>Image</label>
                  <div className="hire-upload-row">
                    <input type="file" ref={fileRef} accept="image/*" className="hire-file-input" />
                    <button type="button" className="admin-btn admin-btn-secondary" onClick={handleUpload} disabled={uploading}>
                      {uploading ? 'Uploading...' : 'Upload'}
                    </button>
                  </div>
                  {imageUrl && (
                    <div className="hire-preview">
                      <img src={imageUrl} alt="Preview" />
                      <button type="button" className="hire-remove-img" onClick={() => setImageUrl('')}>Remove</button>
                    </div>
                  )}
                  <input type="hidden" value={imageUrl} />
                </div>
                <div className="admin-modal-footer">
                  <button type="button" className="admin-btn admin-btn-secondary" onClick={resetForm}>Cancel</button>
                  <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : editing ? 'Update' : 'Save Package'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {services.length === 0 ? (
        <div className="admin-empty-state">
          <p>No hire packages yet. Click "Add Package" to create one.</p>
        </div>
      ) : (
        <div className="admin-table-card">
          <h2>All Packages ({services.length})</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Title</th>
                  <th>Capacity</th>
                  <th>Price</th>
                  <th>Plan</th>
                  <th>Features</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.map(s => (
                  <tr key={s.id}>
                    <td data-label="Image">
                      {s.imageUrl ? (
                        <img src={s.imageUrl} alt={s.title} className="hire-table-img" />
                      ) : (
                        <span className="hire-table-img-placeholder">—</span>
                      )}
                    </td>
                    <td data-label="Title"><span className="admin-cell-name">{s.title}</span></td>
                    <td data-label="Capacity">{s.capacity} seats</td>
                    <td data-label="Price" className="admin-cell-price">GH₵ {s.price} <span className="admin-cell-sub">/{s.priceLabel}</span></td>
                    <td data-label="Plan">
                      <span style={{ fontSize: '.85rem', color: plans.find(p => p.id === s.subscriptionPlanId) ? '#008f37' : '#9ca3af' }}>
                        {plans.find(p => p.id === s.subscriptionPlanId)?.name || 'All'}
                      </span>
                    </td>
                    <td data-label="Features">
                      <div className="days-mini">
                        {(s.features || []).slice(0, 4).map(f => (
                          <span key={f} className="day-dot active" title={f}>{f.charAt(0)}</span>
                        ))}
                        {(s.features || []).length > 4 && (
                          <span className="day-dot" title={`+${(s.features || []).length - 4} more`}>+{(s.features || []).length - 4}</span>
                        )}
                      </div>
                    </td>
                    <td data-label="Status">
                      <span className="admin-status-badge" style={{
                        background: (s.isActive ?? true) ? '#d1fae5' : '#fee2e2',
                        color: (s.isActive ?? true) ? '#065f46' : '#991b1b'
                      }}>
                        {(s.isActive ?? true) ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <div className="admin-row-actions">
                        <button className="admin-action-edit" onClick={() => handleEdit(s)}>Edit</button>
                        <button className="admin-action-edit" onClick={() => toggleActive(s)} style={{ color: (s.isActive ?? true) ? '#ea580c' : '#16a34a' }}>
                          {(s.isActive ?? true) ? 'Deactivate' : 'Activate'}
                        </button>
                        <button className="admin-action-delete" onClick={() => handleDelete(s.id!)}>Delete</button>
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

export default HireServicesPage
