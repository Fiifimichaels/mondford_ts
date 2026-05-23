import { useEffect, useState } from 'react'
import { Timestamp } from 'firebase/firestore'
import { db, auth } from '../../firebase'
import { collection, addDoc } from 'firebase/firestore'
import {
  getAllSubPlans, getAllSubscriptionPlans, createSubPlan, updateSubPlan, deleteSubPlan, logActivity,
  type SubPlanData, type SubscriptionPlanData
} from '../../services/firestore'

const defaultFeatures = [
  'Dedicated bus for your staff',
  'Route planning included',
  'Employee management dashboard',
  'Driver assignment',
  'Cancel anytime',
]

function SubplansPage() {
  const [subplans, setSubplans] = useState<(SubPlanData & { id: string })[]>([])
  const [subscriptionPlans, setSubscriptionPlans] = useState<(SubscriptionPlanData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<SubPlanData & { id: string } | null>(null)
  const [selectedSubscriptionPlanId, setSelectedSubscriptionPlanId] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState(0)
  const [seatCapacity, setSeatCapacity] = useState(40)
  const [smsLimit, setSmsLimit] = useState(0)
  const [features, setFeatures] = useState<string[]>(defaultFeatures)
  const [featureInput, setFeatureInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [seeding, setSeeding] = useState(false)

  const handleSeed = async () => {
    if (!window.confirm('Seed default subplans (Basic, Standard, Premium)?')) return
    setSeeding(true)
    setMessage('')
    try {
      // Check if subscription plans exist, if not seed them first
      if (!subscriptionPlans.length) {
        const seedPlansData = [
          { name: 'Monthly', durationMonths: 1, discountPercent: 0, description: 'Pay monthly, no long-term commitment.', features: ['Dedicated bus for your staff', 'Route planning included', 'Employee management dashboard', 'Driver assignment', 'Cancel anytime'], isActive: true },
          { name: 'Quarterly', durationMonths: 3, discountPercent: 10, description: 'Save 10% with quarterly billing.', features: ['All Monthly features', '10% discount', 'Priority support'], isActive: true },
          { name: 'Half Year', durationMonths: 6, discountPercent: 20, description: 'Save 20% with bi-annual billing.', features: ['All Monthly features', '20% discount', 'Priority support', 'Dedicated account manager'], isActive: true },
          { name: 'Yearly', durationMonths: 12, discountPercent: 35, description: 'Best value — save 35% with annual billing.', features: ['All Monthly features', '35% discount', 'Priority support', 'Dedicated account manager', 'Free route optimization'], isActive: true },
        ]
        
        // Create subscription plans
        for (const p of seedPlansData) {
          await addDoc(collection(db, 'subscription_plans'), { ...p, createdAt: Timestamp.now() })
        }
        
        // Update state with new plans
        const newPlans = await getAllSubscriptionPlans()
        setSubscriptionPlans(newPlans)
        
        if (newPlans.length > 0) {
          setSelectedSubscriptionPlanId(newPlans[0].id)
        }
        
        setMessage('Subscription plans seeded. Now seeding sub-plans...')
      }
      
      // Get the first plan to use
      const plansToUse = subscriptionPlans.length > 0 ? subscriptionPlans : await getAllSubscriptionPlans()
      
      if (plansToUse.length === 0) {
        throw new Error('No subscription plans found after seeding')
      }
      
      const targetPlanId = plansToUse[0].id
      const seedSubPlansData = [
        { subscriptionPlanId: targetPlanId, name: 'Basic', description: 'Essential features for small teams', price: 299, seatCapacity: 20, features: ['Dedicated bus for your staff', 'Route planning included', 'Employee management dashboard'], isActive: true },
        { subscriptionPlanId: targetPlanId, name: 'Standard', description: 'Full features for growing organizations', price: 599, seatCapacity: 40, features: ['Dedicated bus for your staff', 'Route planning included', 'Employee management dashboard', 'Driver assignment'], isActive: true },
        { subscriptionPlanId: targetPlanId, name: 'Premium', description: 'Advanced features with priority support', price: 999, seatCapacity: 60, features: ['All Standard features', 'Dedicated account manager', 'Custom integrations', '24/7 support'], isActive: true },
      ]
      
      for (const sp of seedSubPlansData) {
        await addDoc(collection(db, 'sub_plans'), { ...sp, createdAt: Timestamp.now() })
      }
      
      setMessage('Default subplans seeded successfully!')
      
      // Refresh the lists
      await fetchSubplans()
      await fetchSubscriptionPlans()
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to seed subplans'
      setMessage(errorMsg)
      console.error('Seeding error:', errorMsg)
    } finally {
      setSeeding(false)
    }
  }

  const fetchSubplans = async () => {
    setLoading(true)
    try {
      const data = await getAllSubPlans()
      setSubplans(data.sort((a, b) => a.price - b.price))
    } catch (e) {
      console.error('Failed to fetch subplans:', e)
    } finally { setLoading(false) }
  }

  const fetchSubscriptionPlans = async () => {
    try {
      const data = await getAllSubscriptionPlans()
      setSubscriptionPlans(data)
      if (data.length && !selectedSubscriptionPlanId) {
        setSelectedSubscriptionPlanId(data[0].id)
      }
    } catch (e) {
      console.error('Failed to fetch subscription plans:', e)
    }
  }

  useEffect(() => {
    fetchSubscriptionPlans()
    fetchSubplans()
  }, [])

  const resetForm = () => {
    setName('')
    setDescription('')
    setPrice(0)
    setSeatCapacity(40)
    setSmsLimit(0)
    setFeatures(defaultFeatures)
    setFeatureInput('')
    setEditing(null)
    setShowForm(false)
    setMessage('')
  }

  const handleEdit = (sp: SubPlanData & { id: string }) => {
    setSelectedSubscriptionPlanId(sp.subscriptionPlanId)
    setName(sp.name)
    setDescription(sp.description)
    setPrice(sp.price)
    setSeatCapacity(sp.seatCapacity)
    setSmsLimit(sp.smsLimit || 0)
    setFeatures(sp.features || [])
    setEditing(sp)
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
    if (!name || !selectedSubscriptionPlanId || price < 0) {
      setMessage('Name, subscription plan, and price are required.')
      return
    }
    setSaving(true)
    setMessage('')
    try {
      const data = {
        subscriptionPlanId: selectedSubscriptionPlanId,
        name,
        description,
        price,
        seatCapacity,
        smsLimit: smsLimit || 0,
        features,
        isActive: true
      }
      
      if (editing) {
        await updateSubPlan(editing.id, data)
        logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Update Sub Plan', details: `${data.name} - GH₵ ${data.price}` }).catch(() => {})
      } else {
        await createSubPlan(data)
        logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Create Sub Plan', details: `${data.name} - GH₵ ${data.price}` }).catch(() => {})
      }
      resetForm()
      fetchSubplans()
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : 'Failed to save subplan')
    } finally { setSaving(false) }
  }

  const handleToggleActive = async (sp: SubPlanData & { id: string }) => {
    const newStatus = !sp.isActive
    if (!window.confirm(`${newStatus ? 'Activate' : 'Deactivate'} this subplan?`)) return
    try {
      await updateSubPlan(sp.id, { isActive: newStatus })
      logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: newStatus ? 'Activate Sub Plan' : 'Deactivate Sub Plan', details: sp.name }).catch(() => {})
      fetchSubplans()
    } catch (e) {
      console.error('Failed to toggle subplan:', e)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this subplan permanently?')) return
    try {
      await deleteSubPlan(id)
      const subplan = subplans.find(s => s.id === id)
      logActivity({ userName: auth.currentUser?.email?.split('@')[0] || 'Admin', userEmail: auth.currentUser?.email || '', action: 'Delete Sub Plan', details: subplan ? `${subplan.name} - GH₵ ${subplan.price}` : id }).catch(() => {})
      fetchSubplans()
    } catch (e) {
      console.error('Failed to delete subplan:', e)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1 className="admin-page-title">Subscription Plans</h1>
        <p className="admin-page-desc">Manage subscription plans and pricing tiers for organizations.</p>
        {!showForm && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="admin-add-btn" onClick={() => { setShowForm(true); setEditing(null); resetForm() }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18"><path d="M12 5v14m-7-7h14" /></svg>
              Add Sub-Plan
            </button>
            <button className="admin-btn admin-btn-primary" onClick={handleSeed} disabled={seeding}>
              {seeding ? 'Seeding...' : 'Seed Defaults'}
            </button>
          </div>
        )}
      </div>

      {showForm && (
        <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="modal-content" style={{ maxWidth: 700, width: '90%', maxHeight: '90vh', overflowY: 'auto', padding: 28, background: '#fff', borderRadius: 14 }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#1a2332', marginBottom: 20 }}>{editing ? 'Edit Sub-Plan' : 'New Sub-Plan'}</h3>
            <form onSubmit={handleSubmit}>
              {message && <div className="admin-form-msg">{message}</div>}

              <div className="admin-form-group">
                <label>Subscription Plan *</label>
                <select value={selectedSubscriptionPlanId} onChange={e => setSelectedSubscriptionPlanId(e.target.value)} required>
                  <option value="">Select a plan</option>
                  {subscriptionPlans.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                <div className="admin-form-group" style={{ flex: '1 1 200px' }}>
                  <label>Sub-Plan Name *</label>
                  <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Basic" required />
                </div>
                <div className="admin-form-group" style={{ flex: '1 1 150px' }}>
                  <label>Price (GH₵) *</label>
                  <input type="number" min={0} step={0.01} value={price} onChange={e => setPrice(Number(e.target.value))} required />
                </div>
                <div className="admin-form-group" style={{ flex: '1 1 150px' }}>
                  <label>Seat Capacity</label>
                  <input type="number" min={1} value={seatCapacity} onChange={e => setSeatCapacity(Number(e.target.value))} placeholder="Bus seat capacity" />
                </div>
                <div className="admin-form-group" style={{ flex: '1 1 150px' }}>
                  <label>SMS Limit <span style={{ fontWeight: 400, color: '#9ca3af', fontSize: '.8rem' }}>(0 = unlimited)</span></label>
                  <input type="number" min={0} value={smsLimit} onChange={e => setSmsLimit(Number(e.target.value))} placeholder="Monthly SMS limit" />
                </div>
              </div>

              <div className="admin-form-group">
                <label>Description</label>
                <textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Brief description of this sub-plan" />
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
                <button type="submit" className="admin-save-btn" disabled={saving}>{saving ? 'Saving...' : editing ? 'Update Sub-Plan' : 'Create Sub-Plan'}</button>
                <button type="button" className="admin-cancel-btn" onClick={resetForm}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="admin-loading" style={{ minHeight: 200 }}><div className="spinner" /></div>
      ) : subplans.length === 0 ? (
        <div className="admin-empty-state">
          <p>No subscription sub-plans yet. Add one or seed default sub-plans.</p>
          <button className="admin-btn admin-btn-primary" style={{ marginTop: 16 }} onClick={handleSeed} disabled={seeding || !subscriptionPlans.length}>
            {!subscriptionPlans.length ? 'No Plans Available' : seeding ? 'Seeding...' : 'Seed Default Sub-Plans'}
          </button>
        </div>
      ) : (
        <div className="admin-card">
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Plan</th>
                  <th>Price (GH₵)</th>
                  <th>Seats</th>
                  <th>SMS Limit</th>
                  <th>Features</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {subplans.map(sp => {
                  const plan = subscriptionPlans.find(p => p.id === sp.subscriptionPlanId)
                  return (
                    <tr key={sp.id}>
                      <td data-label="Name"><span className="admin-cell-name">{sp.name}</span></td>
                      <td data-label="Plan"><span style={{ fontSize: '.9rem', color: '#6b7280' }}>{plan?.name || '—'}</span></td>
                      <td data-label="Price" style={{ fontWeight: 600, color: '#16a34a' }}>{sp.price.toFixed(2)}</td>
                      <td data-label="Seats">{sp.seatCapacity} seats</td>
                      <td data-label="SMS Limit" style={{ fontSize: '.9rem' }}>{sp.smsLimit ? `${sp.smsLimit}/mo` : 'Unlimited'}</td>
                      <td data-label="Features" style={{ maxWidth: 200 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {sp.features?.slice(0, 3).map((f, i) => (
                            <span key={i} style={{ padding: '2px 6px', background: '#f3f4f6', borderRadius: 4, fontSize: '.75rem', color: '#6b7280' }}>{f}</span>
                          ))}
                          {sp.features?.length > 3 && <span style={{ fontSize: '.75rem', color: '#9ca3af' }}>+{sp.features.length - 3}</span>}
                        </div>
                      </td>
                      <td data-label="Status">
                        <span className="admin-status-badge" style={{
                          background: sp.isActive ? '#d1fae5' : '#fee2e2',
                          color: sp.isActive ? '#065f46' : '#991b1b'
                        }}>{sp.isActive ? 'Active' : 'Inactive'}</span>
                      </td>
                      <td data-label="Actions">
                        <div className="admin-row-actions">
                          <button className="admin-action-edit" onClick={() => handleEdit(sp)}>Edit</button>
                          <button className="admin-action-edit" onClick={() => handleToggleActive(sp)}
                            style={{ color: sp.isActive ? '#ea580c' : '#16a34a' }}>
                            {sp.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button className="admin-action-delete" onClick={() => handleDelete(sp.id)}>Delete</button>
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

export default SubplansPage
