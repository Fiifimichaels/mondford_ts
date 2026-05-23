import { useEffect, useState } from 'react'
import {
  getAllDrivers, createDriver, updateDriver, deleteDriver,
  getHireServiceById, getAllOrganizations, getHireServices, snapshotToArray, getRoutes,
  type DriverData, type HireServiceData, type RouteData
} from '../../services/firestore'
import { callCreateDriverUser, callResendDriverCredentials } from '../../services/orgService'

function AdminDriversPage() {
  const [drivers, setDrivers] = useState<(DriverData & { id: string })[]>([])
  const [orgMap, setOrgMap] = useState<Record<string, string>>({})
  const [busOptions, setBusOptions] = useState<{ id: string; title: string; capacity: number }[]>([])
  const [busMap, setBusMap] = useState<Record<string, string>>({})
  const [busCapacity, setBusCapacity] = useState<Record<string, number>>({})
  const [routes, setRoutes] = useState<(RouteData & { id: string })[]>([])
  const [assignmentType, setAssignmentType] = useState<'org' | 'route'>('org')
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<DriverData & { id: string } | null>(null)
  const [form, setForm] = useState({ orgId: '', routeId: '', fullName: '', phone: '', email: '', licenseNumber: '', assignedBus: '' })
  const [saving, setSaving] = useState(false)
  const [sendCredentials, setSendCredentials] = useState(false)
  const [formError, setFormError] = useState('')
  const [formSuccess, setFormSuccess] = useState('')
  const [resettingPw, setResettingPw] = useState(false)
  const [resetPwMsg, setResetPwMsg] = useState('')
  const [selectedBusDetails, setSelectedBusDetails] = useState<{ title: string; capacity: number; imageUrl?: string } | null>(null)

  const load = async () => {
    try {
      const [d, orgs, routesSnap] = await Promise.all([getAllDrivers(), getAllOrganizations(), getRoutes()])
      setDrivers(d)
      setRoutes(snapshotToArray<RouteData>(routesSnap))
      const om: Record<string, string> = {}
      orgs.forEach(o => { om[o.id] = o.name })
      setOrgMap(om)
      const bm: Record<string, string> = {}
      await Promise.all(d.map(async dr => {
        if (dr.assignedBus && !bm[dr.assignedBus]) {
          const bus = await getHireServiceById(dr.assignedBus)
          if (bus) bm[bus.id!] = bus.title
        }
      }))
      setBusMap(bm)
      const snap = await getHireServices()
      const list = snapshotToArray<HireServiceData>(snap).filter(b => b.isActive !== false)
      setBusOptions(list.map(b => ({ id: b.id!, title: b.title, capacity: b.capacity })))
      const bc: Record<string, number> = {}
      list.forEach(b => { bc[b.id!] = b.capacity })
      setBusCapacity(bc)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const resetForm = () => { setForm({ orgId: '', routeId: '', fullName: '', phone: '', email: '', licenseNumber: '', assignedBus: '' }); setSendCredentials(false); setAssignmentType('org'); setFormError(''); setFormSuccess(''); setResetPwMsg(''); setSelectedBusDetails(null) }

  const handleEdit = (d: DriverData & { id: string }) => {
    setForm({
      orgId: d.orgId || '',
      routeId: d.routeId || '',
      fullName: d.fullName,
      phone: d.phone,
      email: d.email || '',
      licenseNumber: d.licenseNumber,
      assignedBus: d.assignedBus || '',
    })
    setAssignmentType(d.routeId ? 'route' : 'org')
    setEditing(d)
    setShowForm(true)
    setSendCredentials(false)
    setFormError('')
    setFormSuccess('')
    setResetPwMsg('')
    const bus = busOptions.find(b => b.id === d.assignedBus)
    setSelectedBusDetails(bus ? { title: bus.title, capacity: bus.capacity } : null)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (!form.fullName || !form.phone || !form.licenseNumber) {
      setFormError('Name, Phone, and License Number are required.')
      return
    }
    if (!editing && !form.email) {
      setFormError('Email is required to create login credentials for the driver.')
      return
    }
    setSaving(true)
    try {
      const data: Record<string, any> = {
        fullName: form.fullName,
        phone: form.phone,
        email: form.email,
        licenseNumber: form.licenseNumber,
        isActive: editing ? editing.isActive : true,
      }
      if (assignmentType === 'org') {
        data.orgId = form.orgId || null
        data.routeId = null
      } else {
        data.routeId = form.routeId || null
        data.orgId = null
      }
      if (form.assignedBus) data.assignedBus = form.assignedBus

      if (editing) {
        await updateDriver(editing.id, data as any)
      } else {
        const driverRef = await createDriver(data as any)
        if (sendCredentials && form.email) {
          await callCreateDriverUser({
            orgId: assignmentType === 'org' ? form.orgId : undefined,
            email: form.email,
            fullName: form.fullName,
            phone: form.phone,
            licenseNumber: form.licenseNumber,
            driverId: driverRef.id,
          })
        }
      }
      setFormSuccess(editing ? 'Driver updated successfully.' : 'Driver added successfully.')
      resetForm()
      setEditing(null)
      setShowForm(false)
      load()
    } catch (err: any) {
      setFormError(err.message || 'Failed to save driver.')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (d: DriverData & { id: string }) => {
    const action = d.isActive ? 'deactivate' : 'activate'
    if (!confirm(`Are you sure you want to ${action} this driver?`)) return
    try {
      await updateDriver(d.id, { isActive: !d.isActive })
      setFormSuccess(d.isActive ? 'Driver deactivated.' : 'Driver activated.')
      setTimeout(() => setFormSuccess(''), 3000)
      load()
    } catch {
      setFormError('Failed to update driver status.')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this driver permanently?')) return
    try {
      await deleteDriver(id)
      setFormSuccess('Driver deleted.')
      setTimeout(() => setFormSuccess(''), 3000)
      load()
    } catch {
      setFormError('Failed to delete driver.')
    }
  }

  const handleResetPassword = async (d: DriverData & { id: string }) => {
    if (!confirm(`Reset password for ${d.fullName}? New credentials will be sent via email and SMS.`)) return
    setResettingPw(true)
    setResetPwMsg('')
    try {
      await callResendDriverCredentials({ driverId: d.id })
      setFormSuccess('Password reset — new credentials sent to driver email and phone.')
      setShowForm(false)
      setEditing(null)
      resetForm()
    } catch (err: any) {
      setResetPwMsg(err.message || 'Failed to reset password.')
    } finally { setResettingPw(false) }
  }

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading drivers...</p></div>
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h2 className="admin-page-title">All Drivers</h2>
          <p className="admin-page-desc">Create, edit, assign buses, and manage drivers across all organizations.</p>
        </div>
        <div className="admin-page-actions">
          <button className="admin-btn admin-btn-primary" onClick={() => { setShowForm(true); setEditing(null); resetForm() }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path d="M12 5v14m-7-7h14" />
            </svg>
            Add Driver
          </button>
        </div>
      </div>

      {resetPwMsg && (
        <div style={{
          padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: '.85rem',
          background: resetPwMsg.includes('sent') ? '#d1fae5' : '#fee2e2',
          color: resetPwMsg.includes('sent') ? '#065f46' : '#991b1b',
          border: `1px solid ${resetPwMsg.includes('sent') ? '#a7f3d0' : '#fecaca'}`,
        }}>{resetPwMsg}</div>
      )}

      {formSuccess && (
        <div style={{
          padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: '.85rem',
          background: '#d1fae5', color: '#065f46', border: '1px solid #a7f3d0',
        }}>{formSuccess}</div>
      )}

      {showForm && (
        <div className="admin-modal-overlay">
          <div className="admin-modal" style={{ maxWidth: 560 }}>
            <div className="admin-modal-header">
              <h3>{editing ? 'Edit Driver' : 'Add Driver'}</h3>
              <button className="admin-modal-close" onClick={() => { setShowForm(false); setEditing(null); resetForm() }}>&times;</button>
            </div>
            {formError && (
              <div style={{
                padding: '10px 14px', margin: '12px 16px 0', borderRadius: 6, fontSize: '.85rem',
                background: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca',
              }}>{formError}</div>
            )}
            <form onSubmit={handleSave}>
              <div className="admin-modal-body">
                {editing && (
                  <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '10px 14px', borderRadius: 8, marginBottom: 16,
                    background: '#f9fafb', border: '1px solid #e5e7eb',
                  }}>
                    <span style={{ fontSize: '.85rem', color: '#374151' }}>Status</span>
                    <label className="status-toggle" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '.85rem' }}>
                      <input type="checkbox" checked={editing.isActive}
                        onChange={e => setEditing({ ...editing, isActive: e.target.checked })} />
                      <span style={{
                        padding: '2px 10px', borderRadius: 4, fontSize: '.8rem', fontWeight: 600,
                        background: editing.isActive ? '#d1fae5' : '#fee2e2',
                        color: editing.isActive ? '#065f46' : '#991b1b',
                      }}>{editing.isActive ? 'Active' : 'Inactive'}</span>
                    </label>
                  </div>
                )}

                <div className="admin-form-group">
                  <label>Assignment Type</label>
                  <div className="assign-type-toggle" style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                    {[
                      { key: 'org' as const, label: 'Organization', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
                      { key: 'route' as const, label: 'Booking Route', icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7' },
                    ].map(opt => {
                      const active = assignmentType === opt.key
                      return (
                        <button key={opt.key} type="button" onClick={() => setAssignmentType(opt.key)}
                          style={{
                            flex: 1, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
                            padding: '10px 14px', borderRadius: 8, border: `2px solid ${active ? '#008f37' : '#d1d5db'}`,
                            background: active ? '#f0fdf4' : '#fff', transition: 'all .15s',
                            fontSize: '.85rem', fontWeight: active ? 600 : 400, color: active ? '#008f37' : '#374151',
                          }}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="18" height="18" style={{ flexShrink: 0 }}>
                            <path d={opt.icon} />
                          </svg>
                          {opt.label}
                          {active && (
                            <svg viewBox="0 0 24 24" fill="none" stroke="#008f37" strokeWidth="2.5" width="16" height="16" style={{ marginLeft: 'auto' }}>
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {assignmentType === 'org' ? (
                  <div className="admin-form-group">
                    <label>Organization</label>
                    <select value={form.orgId} onChange={e => setForm(p => ({ ...p, orgId: e.target.value }))} className="admin-input">
                      <option value="">Select organization</option>
                      {Object.entries(orgMap).map(([id, name]) => (
                        <option key={id} value={id}>{name}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="admin-form-group">
                    <label>Booking Route</label>
                    <select value={form.routeId} onChange={e => setForm(p => ({ ...p, routeId: e.target.value }))} className="admin-input">
                      <option value="">Select a route</option>
                      {routes.map(r => (
                        <option key={r.id} value={r.id}>{r.from} → {r.to} ({r.departureTime})</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="admin-form-row">
                  <div className="admin-form-group">
                    <label>Full Name *</label>
                    <input required value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} className="admin-input" />
                  </div>
                  <div className="admin-form-group">
                    <label>Phone *</label>
                    <input required value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} className="admin-input" />
                  </div>
                </div>
                <div className="admin-form-row">
                  <div className="admin-form-group">
                    <label>Email {!editing ? '*' : ''}</label>
                    <input type="email" {...(editing ? {} : { required: true })} value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} className="admin-input" />
                  </div>
                  <div className="admin-form-group">
                    <label>License Number *</label>
                    <input required value={form.licenseNumber} onChange={e => setForm(p => ({ ...p, licenseNumber: e.target.value }))} className="admin-input" />
                  </div>
                </div>

                <div className="admin-form-group">
                  <label>Assigned Bus</label>
                  <select value={form.assignedBus} onChange={e => {
                    setForm(p => ({ ...p, assignedBus: e.target.value }))
                    const bus = busOptions.find(b => b.id === e.target.value)
                    setSelectedBusDetails(bus ? { title: bus.title, capacity: bus.capacity } : null)
                  }} className="admin-input">
                    <option value="">— None —</option>
                    {busOptions.map(b => <option key={b.id} value={b.id}>{b.title} — {b.capacity} seats</option>)}
                  </select>
                  {selectedBusDetails && (
                    <div style={{
                      marginTop: 6, padding: '8px 12px', background: '#f0fdf4', borderRadius: 6,
                      fontSize: '.8rem', color: '#065f46', display: 'flex', gap: 16,
                    }}>
                      <span><strong>Bus:</strong> {selectedBusDetails.title}</span>
                      <span><strong>Capacity:</strong> {selectedBusDetails.capacity} seats</span>
                    </div>
                  )}
                </div>

                {!editing && (
                  <div className="admin-form-group" style={{ marginTop: 8 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '.85rem' }}>
                      <input type="checkbox" checked={sendCredentials} onChange={e => setSendCredentials(e.target.checked)} />
                      Send login credentials via email & SMS
                    </label>
                  </div>
                )}
              </div>
              <div className="admin-modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  {editing && (
                    <button type="button" className="admin-btn admin-btn-secondary" onClick={() => handleResetPassword(editing)} disabled={resettingPw}
                      style={{ padding: '8px 16px', fontSize: '.8rem', color: '#dc2626', borderColor: '#dc2626' }}>
                      {resettingPw ? 'Sending...' : 'Reset Password'}
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="admin-btn admin-btn-secondary" onClick={() => { setShowForm(false); setEditing(null); resetForm() }}>Cancel</button>
                  <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : editing ? 'Update Driver' : 'Add Driver'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {drivers.length === 0 ? (
        <div className="admin-empty-state">
          <p>No drivers found. Click "Add Driver" to create one.</p>
        </div>
      ) : (
        <div className="admin-table-card">
          <h2>Drivers ({drivers.length})</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>License</th>
                  <th>Assignment</th>
                  <th>Assigned Bus</th>
                  <th>Date Joined</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {drivers.map(d => (
                  <tr key={d.id}>
                    <td data-label="Name"><span className="admin-cell-name">{d.fullName}</span></td>
                    <td data-label="Phone">{d.phone}</td>
                    <td data-label="Email">{d.email || '—'}</td>
                    <td data-label="License">{d.licenseNumber}</td>
                    <td data-label="Assignment">
                      {d.routeId ? (
                        <span style={{ color: '#2563eb', fontWeight: 600 }}>
                          Route: {routes.find(r => r.id === d.routeId)?.from} → {routes.find(r => r.id === d.routeId)?.to}
                        </span>
                      ) : d.orgId ? (
                        <span style={{ color: '#008f37', fontWeight: 600 }}>
                          Org: {orgMap[d.orgId] || d.orgId}
                        </span>
                      ) : (
                        <span style={{ color: '#6b7280', fontStyle: 'italic' }}>Unassigned (Available)</span>
                      )}
                    </td>
                    <td data-label="Assigned Bus">
                      {d.assignedBus ? (
                        <div>
                          <span className="admin-status-badge" style={{ background: '#dbeafe', color: '#1e40af' }}>
                            {busMap[d.assignedBus] || 'Bus #' + d.assignedBus.slice(0, 6)}
                          </span>
                          {busCapacity[d.assignedBus] !== undefined && (
                            <div style={{ fontSize: '.75rem', color: '#6b7280', marginTop: 2 }}>
                              {busCapacity[d.assignedBus]} seats
                            </div>
                          )}
                        </div>
                      ) : (
                        <span style={{ color: '#9ca3af' }}>Unassigned</span>
                      )}
                    </td>
                    <td data-label="Date Joined" style={{ whiteSpace: 'nowrap', fontSize: '.85rem', color: '#6b7280' }}>
                      {d.createdAt?.toDate ? d.createdAt.toDate().toLocaleDateString() : '-'}
                    </td>
                    <td data-label="Status">
                      <span className="admin-status-badge" style={{
                        background: d.isActive ? '#d1fae5' : '#fee2e2',
                        color: d.isActive ? '#065f46' : '#991b1b',
                      }}>
                        {d.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <div className="admin-row-actions">
                        <button className="admin-action-edit" onClick={() => handleEdit(d)}>Edit</button>
                        <button className="admin-action-edit" onClick={() => handleToggleActive(d)}
                          style={{ color: d.isActive ? '#ea580c' : '#16a34a' }}>
                          {d.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button className="admin-action-edit" onClick={() => handleResetPassword(d)} disabled={resettingPw}
                          style={{ color: '#7c3aed' }}>
                          Reset Pwd
                        </button>
                        <button className="admin-action-delete" onClick={() => handleDelete(d.id)}>Delete</button>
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

export default AdminDriversPage
