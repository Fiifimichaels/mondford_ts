import { useEffect, useState } from 'react'
import { Timestamp } from 'firebase/firestore'
import { db, auth } from '../../firebase'
import { collection, addDoc } from 'firebase/firestore'
import {
  getAllSubscriptionPlans, createSubscriptionPlan, updateSubscriptionPlan, deleteSubscriptionPlan,
  getHireServices, snapshotToArray, logActivity,
  type SubscriptionPlanData, type HireServiceData
} from '../../services/firestore'

const now = new Date()
const defaultEffectFrom = now.toISOString().split('T')[0]
const defaultEffectTo = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()).toISOString().split('T')[0]

const seedPlansData = [
  { name: 'Monthly', durationMonths: 1, discountPercent: 0, description: 'Pay monthly, no long-term commitment.', features: ['Dedicated bus for your staff', 'Route planning included', 'Employee management dashboard', 'Driver assignment', 'Cancel anytime'], effectFrom: defaultEffectFrom, effectTo: defaultEffectTo, isActive: true },
  { name: 'Quarterly', durationMonths: 3, discountPercent: 10, description: 'Save 10% with quarterly billing.', features: ['All Monthly features', '10% discount', 'Priority support'], effectFrom: defaultEffectFrom, effectTo: defaultEffectTo, isActive: true },
  { name: 'Half Year', durationMonths: 6, discountPercent: 20, description: 'Save 20% with bi-annual billing.', features: ['All Monthly features', '20% discount', 'Priority support', 'Dedicated account manager'], effectFrom: defaultEffectFrom, effectTo: defaultEffectTo, isActive: true },
  { name: 'Yearly', durationMonths: 12, discountPercent: 35, description: 'Best value — save 35% with annual billing.', features: ['All Monthly features', '35% discount', 'Priority support', 'Dedicated account manager', 'Free route optimization'], effectFrom: defaultEffectFrom, effectTo: defaultEffectTo, isActive: true },
]

const defaultFeatures = [
  'Dedicated bus for your staff',
  'Route planning included',
  'Employee management dashboard',
  'Driver assignment',
  'Cancel anytime',
]

function SubscriptionPlansPage() {
  const [plans, setPlans] = useState<(SubscriptionPlanData & { id: string })[]>([])
  const [buses, setBuses] = useState<HireServiceData[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<SubscriptionPlanData & { id: string } | null>(null)
  const [name, setName] = useState('')
  const [durationMonths, setDurationMonths] = useState(1)
  const [discountPercent, setDiscountPercent] = useState(0)
  const [description, setDescription] = useState('')
  const [features, setFeatures] = useState<string[]>(defaultFeatures)
  const [featureInput, setFeatureInput] = useState('')
  const [effectFrom, setEffectFrom] = useState(defaultEffectFrom)
  const [effectTo, setEffectTo] = useState(defaultEffectTo)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [seeding, setSeeding] = useState(false)

  const handleSeed = async () => {
    if (!window.confirm('Seed 4 default subscription plans (Monthly, Quarterly, Half Year, Yearly)?')) return
    setSeeding(true)
    setMessage('')
    try {
      for (const p of seedPlansData) {
        await addDoc(collection(db, 'subscription_plans'), { ...p, createdAt: Timestamp.now() })
      }
      setMessage('Default plans seeded successfully!')
      logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Create Subscription Plan', details: `Seeded ${seedPlansData.length} default plans (${seedPlansData.map(p => p.name).join(', ')})` }).catch(() => {})
      fetchPlans()
    } catch (err: any) {
      setMessage(err.message)
    } finally {
      setSeeding(false)
    }
  }

  const fetchPlans = async () => {
    setLoading(true)
    try {
      const [data, busSnap] = await Promise.all([
        getAllSubscriptionPlans(),
        getHireServices(),
      ])
      data.sort((a, b) => a.durationMonths - b.durationMonths)
      setPlans(data)
      setBuses(snapshotToArray<HireServiceData>(busSnap))
    } catch { } finally { setLoading(false) }
  }

  useEffect(() => { fetchPlans() }, [])

  const resetForm = () => {
    setName('')
    setDurationMonths(1)
    setDiscountPercent(0)
    setDescription('')
    setFeatures(defaultFeatures)
    setFeatureInput('')
    setEffectFrom(defaultEffectFrom)
    setEffectTo(defaultEffectTo)
    setEditing(null)
    setShowForm(false)
    setMessage('')
  }

  const handleEdit = (p: SubscriptionPlanData & { id: string }) => {
    setName(p.name)
    setDurationMonths(p.durationMonths)
    setDiscountPercent(p.discountPercent)
    setDescription(p.description)
    setFeatures(p.features || [])
    setEffectFrom(p.effectFrom || defaultEffectFrom)
    setEffectTo(p.effectTo || defaultEffectTo)
    setEditing(p)
    setShowForm(true)
  }

  const addFeature = () => {
    const f = featureInput.trim()
    if (f && !features.includes(f)) {
      setFeatures([...features, f])
      setFeatureInput('')
    }
  }

  const removeFeature = (idx: number) => {
    setFeatures(features.filter((_, i) => i !== idx))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !durationMonths) {
      setMessage('Name and duration are required.')
      return
    }
    setSaving(true)
    setMessage('')
    try {
      if (editing) {
        await updateSubscriptionPlan(editing.id, { name, durationMonths, discountPercent, description, features, effectFrom, effectTo })
        logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Update Subscription Plan', details: `Updated plan "${name}" (${durationMonths} months, ${discountPercent}% off)` }).catch(() => {})
      } else {
        await createSubscriptionPlan({ name, durationMonths, discountPercent, description, features, effectFrom, effectTo, isActive: true })
        logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Create Subscription Plan', details: `Created plan "${name}" (${durationMonths} months, ${discountPercent}% off)` }).catch(() => {})
      }
      resetForm()
      fetchPlans()
    } catch (err: any) {
      setMessage(err.message)
    } finally { setSaving(false) }
  }

  const handleToggleActive = async (p: SubscriptionPlanData & { id: string }) => {
    const newStatus = !p.isActive
    if (!window.confirm(`${newStatus ? 'Activate' : 'Deactivate'} this plan?`)) return
    await updateSubscriptionPlan(p.id, { isActive: newStatus })
    logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: `${newStatus ? 'Activate' : 'Deactivate'} Subscription Plan`, details: `${newStatus ? 'Activated' : 'Deactivated'} plan "${p.name}"` }).catch(() => {})
    fetchPlans()
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this plan permanently?')) return
    await deleteSubscriptionPlan(id)
    const deletedPlan = plans.find(p => p.id === id)
    logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Delete Subscription Plan', details: `Deleted plan "${deletedPlan?.name || id}"` }).catch(() => {})
    fetchPlans()
  }

  return (
    <div className="settings-page">
      <div className="admin-page-header">
        <h1 className="admin-page-title">Subscription Plans</h1>
        <p className="admin-page-desc">Manage subscription packages, discounts, and features for organizations.</p>
        {!showForm && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="admin-add-btn" onClick={() => { setShowForm(true); setEditing(null); resetForm() }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18"><path d="M12 5v14m-7-7h14" /></svg>
              Add Plan
            </button>
            <button className="admin-btn admin-btn-primary" onClick={handleSeed} disabled={seeding}>
              {seeding ? 'Seeding...' : 'Seed Defaults'}
            </button>
          </div>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="admin-route-form">
          <h3>{editing ? 'Edit Plan' : 'New Plan'}</h3>
          {message && <div className="admin-form-msg">{message}</div>}
          <div className="admin-form-row">
            <div className="admin-form-group">
              <label>Plan Name *</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Monthly" required />
            </div>
            <div className="admin-form-group">
              <label>Duration (months) *</label>
              <input type="number" min={1} value={durationMonths} onChange={e => setDurationMonths(Number(e.target.value))} required />
            </div>
            <div className="admin-form-group">
              <label>Discount %</label>
              <input type="number" min={0} max={100} value={discountPercent} onChange={e => setDiscountPercent(Number(e.target.value))} />
            </div>
          </div>
          <div className="admin-form-row">
            <div className="admin-form-group">
              <label>Effect From</label>
              <input type="date" value={effectFrom} onChange={e => setEffectFrom(e.target.value)} />
            </div>
            <div className="admin-form-group">
              <label>Effect To</label>
              <input type="date" value={effectTo} onChange={e => setEffectTo(e.target.value)} />
            </div>
          </div>
          <div className="admin-form-group">
            <label>Description</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Brief description of the plan" />
          </div>
          <div className="admin-form-group">
            <label>
              Features
              <span style={{ fontWeight: 400, color: '#9ca3af', fontSize: '.8rem', marginLeft: 8 }}>
                (type and press Enter/Add to include)
              </span>
            </label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <input value={featureInput} onChange={e => setFeatureInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addFeature() } }}
                placeholder="Add a feature" style={{ flex: 1 }} />
              <button type="button" className="admin-save-btn" onClick={addFeature} style={{ padding: '8px 16px', fontSize: '.8rem' }}>Add</button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {features.map((f, i) => (
                <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', background: '#f0fdf4', color: '#065f46', borderRadius: 20, fontSize: '.8rem' }}>
                  {f}
                  <button type="button" onClick={() => removeFeature(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626', padding: 0, fontSize: '1rem', lineHeight: 1 }}>&times;</button>
                </span>
              ))}
            </div>
          </div>
          <div className="admin-form-actions">
            <button type="submit" className="admin-save-btn" disabled={saving}>{saving ? 'Saving...' : editing ? 'Update Plan' : 'Create Plan'}</button>
            <button type="button" className="admin-cancel-btn" onClick={resetForm}>Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="admin-loading" style={{ minHeight: 200 }}><div className="spinner" /></div>
      ) : plans.length === 0 ? (
        <div className="admin-empty-state">
          <p>No subscription plans yet. Add one or seed default plans.</p>
          <button className="admin-btn admin-btn-primary" style={{ marginTop: 16 }} onClick={handleSeed} disabled={seeding}>
            {seeding ? 'Seeding...' : 'Seed 4 Default Plans'}
          </button>
        </div>
      ) : (
        <div className="admin-table-card">
          <h2>All Plans ({plans.length})</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Duration</th>
                  <th>Discount</th>
                  <th>Effect From</th>
                  <th>Effect To</th>
                  <th>Description</th>
                  <th>Features</th>
                  <th>Buses</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {plans.map(p => (
                  <tr key={p.id}>
                    <td data-label="Name"><span className="admin-cell-name">{p.name}</span></td>
                    <td data-label="Duration">{p.durationMonths} mo{p.durationMonths > 1 ? 's' : ''}</td>
                    <td data-label="Discount">
                      <span style={{ color: p.discountPercent > 0 ? '#16a34a' : '#6b7280', fontWeight: 600 }}>
                        {p.discountPercent > 0 ? `${p.discountPercent}% off` : '—'}
                      </span>
                    </td>
                    <td data-label="Effect From"><span style={{ fontSize: '.85rem' }}>{p.effectFrom || '—'}</span></td>
                    <td data-label="Effect To"><span style={{ fontSize: '.85rem' }}>{p.effectTo || '—'}</span></td>
                    <td data-label="Description" style={{ maxWidth: 220 }}>
                      <span style={{ fontSize: '.85rem', color: '#4b5563', lineHeight: 1.4 }}>
                        {p.description || '—'}
                      </span>
                    </td>
                    <td data-label="Features" style={{ maxWidth: 280 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {p.features?.slice(0, 5).map((f, i) => (
                          <span key={i} style={{ padding: '2px 6px', background: '#f3f4f6', borderRadius: 4, fontSize: '.75rem', color: '#6b7280' }}>{f}</span>
                        ))}
                        {p.features?.length > 5 && <span style={{ fontSize: '.75rem', color: '#9ca3af' }}>+{p.features.length - 5}</span>}
                      </div>
                    </td>
                    <td data-label="Buses">
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {buses.filter(b => b.subscriptionPlanId === p.id).length > 0 ? (
                          buses.filter(b => b.subscriptionPlanId === p.id).map(b => (
                            <span key={b.id} style={{ padding: '2px 8px', background: '#eff6ff', color: '#1e40af', borderRadius: 4, fontSize: '.75rem', fontWeight: 500 }}>
                              {b.title}
                            </span>
                          ))
                        ) : (
                          <span style={{ fontSize: '.8rem', color: '#9ca3af' }}>None assigned</span>
                        )}
                      </div>
                    </td>
                    <td data-label="Status">
                      <span className="admin-status-badge" style={{
                        background: p.isActive ? '#d1fae5' : '#fee2e2',
                        color: p.isActive ? '#065f46' : '#991b1b'
                      }}>{p.isActive ? 'Active' : 'Inactive'}</span>
                    </td>
                    <td data-label="Actions">
                      <div className="admin-row-actions">
                        <button className="admin-action-edit" onClick={() => handleEdit(p)}>Edit</button>
                        <button className="admin-action-edit" onClick={() => handleToggleActive(p)}
                          style={{ color: p.isActive ? '#ea580c' : '#16a34a' }}>
                          {p.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button className="admin-action-delete" onClick={() => handleDelete(p.id)}>Delete</button>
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

export default SubscriptionPlansPage
