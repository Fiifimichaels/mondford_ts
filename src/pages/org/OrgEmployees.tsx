import { useState, useEffect, useRef } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  getEmployeesByOrg, createEmployee, updateEmployee, deleteEmployee, bulkCreateEmployees,
  getDepartmentsByOrg, getOrgPlanLimits, getUidByEmail, type OrganizationData, type EmployeeData, type DepartmentData
} from '../../services/firestore'
import { callCreateEmployeeUser, callCreateOrgAdminUser, callUpdateUserCredentials } from '../../services/orgService'
const genId = () => 'EMP-' + Math.random().toString(36).slice(2, 6).toUpperCase()
const genPassword = () => 'Emp@' + Math.random().toString(36).slice(2, 8).toUpperCase()

function AddEmployeeModal({ org, departments, editing, onClose, onSaved }: {
  org: OrganizationData & { id: string }
  departments: (DepartmentData & { id: string })[]
  editing: (EmployeeData & { id: string }) | null
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState({ fullName: '', employeeId: '', phone: '', email: '', homeAddress: '', shiftTime: '', departmentId: '', pickupPreference: '', password: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showPw, setShowPw] = useState(false)

  useEffect(() => {
    if (editing) {
      setForm({
        fullName: editing.fullName,
        employeeId: editing.employeeId || '',
        phone: editing.phone,
        email: editing.email,
        homeAddress: editing.homeAddress,
        shiftTime: editing.shiftTime,
        departmentId: editing.departmentId || '',
        pickupPreference: editing.pickupPreference || '',
        password: '',
      })
    }
  }, [editing])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    const employeeId = form.employeeId || genId()
    const password = !editing && !form.password ? genPassword() : form.password
    try {
      const { password: _, ...employeeFields } = form
      if (editing) {
        await updateEmployee(editing.id, { ...employeeFields, employeeId, orgId: org.id })
        if (form.password) {
          const uid = await getUidByEmail(editing.email)
          if (uid) {
            await callUpdateUserCredentials({
              uid,
              email: form.email,
              phone: form.phone,
              password: form.password,
              role: 'org_staff'
            })
          } else {
            throw new Error('Associated user authentication account not found. Please contact support.')
          }
        }
      } else {
        await callCreateEmployeeUser({ orgId: org.id, email: form.email, fullName: form.fullName, phone: form.phone, employeeId, password })
        await createEmployee({ ...employeeFields, employeeId, orgId: org.id, isActive: true })
      }
      onSaved()
      onClose()
    } catch (err: any) {
      setError(err.message || 'Failed to save employee.')
    } finally { setSaving(false) }
  }

  return (
    <div className="admin-modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal">
        <div className="admin-modal-header">
          <div>
            <h3>{editing ? 'Edit Employee' : 'Add Employee'}</h3>
            <p style={{ fontSize: '.8rem', color: '#6b7280', margin: '4px 0 0' }}>
              {editing ? 'Update employee information.' : 'Fill in the details below. Login credentials will be sent to the employee.'}
            </p>
          </div>
          <button className="admin-modal-close" onClick={onClose}>&times;</button>
        </div>
        <form onSubmit={handleSave}>
          <div className="admin-modal-body">
            {error && <div className="admin-form-msg">{error}</div>}

            <div className="admin-form-divider"><h4>Personal Information</h4></div>
            <div className="admin-form-row">
              <div className="admin-form-group">
                <label>Full Name *</label>
                <input className="admin-input" required value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} />
              </div>
              <div className="admin-form-group">
                <label>Phone *</label>
                <input className="admin-input" required value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
              </div>
            </div>
            <div className="admin-form-row">
              <div className="admin-form-group">
                <label>Email *</label>
                <input className="admin-input" type="email" required value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
              </div>
              <div className="admin-form-group">
                <label>Home Address</label>
                <input className="admin-input" value={form.homeAddress} onChange={e => setForm(p => ({ ...p, homeAddress: e.target.value }))} />
              </div>
            </div>

            <div className="admin-form-divider"><h4>Account & Work</h4></div>
            <div className="admin-form-row">
              <div className="admin-form-group">
                <label>Employee ID</label>
                <input className="admin-input" value={form.employeeId} onChange={e => setForm(p => ({ ...p, employeeId: e.target.value }))} placeholder="Auto-generate if blank" />
              </div>
              <div className="admin-form-group">
                <label>{editing ? 'Update Password (Optional)' : 'Set Password *'}</label>
                <div className="password-field-wrap">
                  <input className="admin-input" type={showPw ? 'text' : 'password'} required={!editing} value={form.password}
                    onChange={e => setForm(p => ({ ...p, password: e.target.value }))} placeholder={editing ? "Leave blank to keep current" : "Min 6 characters"} minLength={6}
                    style={{ borderRadius: '8px 0 0 8px' }} />
                  <button type="button" className="password-toggle-btn" onClick={() => setShowPw(o => !o)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="18" height="18">
                      {showPw
                        ? <g><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" /><path d="M1 1l22 22" /></g>
                        : <g><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></g>
                      }
                    </svg>
                  </button>
                </div>
              </div>
            </div>
            <div className="admin-form-row">
              <div className="admin-form-group">
                <label>Shift Time</label>
                <input className="admin-input" value={form.shiftTime} onChange={e => setForm(p => ({ ...p, shiftTime: e.target.value }))} placeholder="e.g. 08:00" />
              </div>
              <div className="admin-form-group">
                <label>Department</label>
                <select className="admin-input" value={form.departmentId} onChange={e => setForm(p => ({ ...p, departmentId: e.target.value }))}>
                  <option value="">None</option>
                  {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            </div>
          </div>
          <div className="admin-modal-footer">
            <button type="button" className="admin-btn admin-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Employee' : 'Save Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function OrgEmployees() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const [loading, setLoading] = useState(true)
  const [employees, setEmployees] = useState<(EmployeeData & { id: string })[]>([])
  const [departments, setDepartments] = useState<(DepartmentData & { id: string })[]>([])
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<EmployeeData & { id: string } | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [planLimits, setPlanLimits] = useState<{ employeeLimit: number; isFree: boolean } | null>(null)
  const [resendingId, setResendingId] = useState<string | null>(null)

  const load = () => {
    if (!org?.id) return
    setLoading(true)
    Promise.all([
      getEmployeesByOrg(org.id).then(setEmployees),
      getDepartmentsByOrg(org.id).then(setDepartments),
      getOrgPlanLimits(org.id).then(setPlanLimits),
    ]).catch(() => {}).finally(() => setLoading(false))
  }

  useEffect(load, [org?.id])

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this employee?')) return
    await deleteEmployee(id)
    load()
  }

  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  const toggleAll = () => {
    if (selected.size === employees.length) setSelected(new Set())
    else setSelected(new Set(employees.map(e => e.id!)))
  }

  const handleBulkDelete = async () => {
    if (selected.size === 0) return
    if (!confirm(`Delete ${selected.size} employee${selected.size > 1 ? 's' : ''}?`)) return
    for (const id of selected) await deleteEmployee(id)
    setSelected(new Set())
    load()
  }

  const openAdd = () => {
    if (planLimits && employees.length >= planLimits.employeeLimit) {
      setMessage({ type: 'error', text: `Employee limit reached (${planLimits.employeeLimit}). ${planLimits.isFree ? 'Upgrade your subscription to add more employees.' : ''}` })
      return
    }
    setEditing(null)
    setShowModal(true)
  }
  const openEdit = (e: EmployeeData & { id: string }) => { setEditing(e); setShowModal(true) }

  const handleResendLogin = async (emp: EmployeeData & { id: string }) => {
    setResendingId(emp.id)
    try {
      const pwd = genPassword()
      const uid = await getUidByEmail(emp.email)
      if (!uid) throw new Error('User auth account not found. Try editing and setting a new password.')
      await callUpdateUserCredentials({ uid, email: emp.email, password: pwd, phone: emp.phone, role: 'org_staff' })
      setMessage({ type: 'success', text: `Login credentials resent to ${emp.fullName}.` })
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to resend credentials.' })
    } finally {
      setResendingId(null)
    }
  }

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading employees...</p></div>
  }

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <h2 className="admin-page-title" style={{ margin: 0 }}>Employees</h2>
          <p className="admin-page-desc" style={{ marginTop: 4 }}>Manage your organization's workforce.</p>
        </div>
        <button className="admin-btn admin-btn-primary employees-add-btn" onClick={openAdd}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"><path d="M12 5v14m-7-7h14" /></svg>
          Add Employee
        </button>
      </div>

      {message && (
        <div style={{
          padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: '.9rem',
          background: message.type === 'success' ? '#d1fae5' : '#fee2e2',
          color: message.type === 'success' ? '#065f46' : '#991b1b',
          border: `1px solid ${message.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
        }}>{message.text}</div>
      )}

      {/* Tools section */}
      <div className="admin-card" style={{ marginBottom: 20 }}>
        <div className="admin-card-header" style={{ borderBottom: '1px solid #e2e6ea', padding: '14px 20px' }}>
          <span style={{ fontWeight: 600, fontSize: '.9rem' }}>Tools</span>
        </div>
        <div style={{ padding: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <BulkUploadPanel org={org!} onDone={() => { load(); setMessage({ type: 'success', text: 'Bulk upload complete.' }) }} />
          <CreateAdminPanel org={org!} onDone={() => setMessage({ type: 'success', text: 'Admin account created. Login details sent via email/SMS.' })} />
        </div>
      </div>

      {/* Employee table */}
      <div className="admin-card" style={{ padding: 0 }}>
        {employees.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#6b7280' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48" style={{ color: '#d1d5db', marginBottom: 12 }}>
              <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <p>No employees yet.</p>
            <button className="admin-btn admin-btn-primary" onClick={openAdd} style={{ marginTop: 8 }}>Add Employee</button>
          </div>
        ) : (
          <>
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '14px 20px', borderBottom: '1px solid #e2e6ea',
            }}>
              <span style={{ fontWeight: 600, fontSize: '.9rem', color: '#1a2332' }}>
                All Employees ({employees.length})
              </span>
              {selected.size > 0 && (
                <button className="admin-btn admin-btn-secondary" onClick={handleBulkDelete}
                  style={{ color: '#dc2626', borderColor: '#dc2626', padding: '6px 14px', fontSize: '.8rem' }}>
                  Delete ({selected.size})
                </button>
              )}
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 40 }}>
                      <input type="checkbox" checked={selected.size === employees.length && employees.length > 0}
                        onChange={toggleAll} />
                    </th>
                    <th style={{ width: 40 }}>#</th>
                    <th>Name</th>
                    <th>Employee ID</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Shift</th>
                    <th>Department</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((emp, i) => (
                    <tr key={emp.id} style={{ background: selected.has(emp.id!) ? 'rgba(0,143,55,.06)' : undefined }}>
                      <td onClick={e => e.stopPropagation()}>
                        <input type="checkbox" checked={selected.has(emp.id!)} onChange={() => toggle(emp.id!)} />
                      </td>
                      <td style={{ color: '#9ca3af', fontSize: '.85rem' }}>{i + 1}</td>
                      <td data-label="Name"><span style={{ fontWeight: 500 }}>{emp.fullName}</span></td>
                      <td data-label="ID" style={{ fontSize: '.85rem' }}>{emp.employeeId}</td>
                      <td data-label="Phone">{emp.phone}</td>
                      <td data-label="Email" style={{ fontSize: '.85rem', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}>{emp.email}</td>
                      <td data-label="Shift">{emp.shiftTime || <span style={{ color: '#9ca3af' }}>—</span>}</td>
                      <td data-label="Department">
                        {emp.departmentId ? (
                          <span className="admin-status-badge" style={{ background: '#ede9fe', color: '#6d28d9' }}>
                            {departments.find(d => d.id === emp.departmentId)?.name || '—'}
                          </span>
                        ) : (
                          <span style={{ color: '#9ca3af' }}>—</span>
                        )}
                      </td>
                      <td data-label="Actions">
                        <div className="admin-row-actions">
                          <button className="admin-action-edit" onClick={() => openEdit(emp)}>Edit</button>
                          <button className="admin-action-edit" disabled={resendingId === emp.id} onClick={() => handleResendLogin(emp)} style={resendingId === emp.id ? { opacity: .6 } : {}}>
                            {resendingId === emp.id ? 'Sending...' : 'Resend Login'}
                          </button>
                          <button className="admin-action-delete" onClick={() => handleDelete(emp.id)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {showModal && (
        <AddEmployeeModal
          org={org!}
          departments={departments}
          editing={editing}
          onClose={() => { setShowModal(false); setEditing(null) }}
          onSaved={() => { load(); setMessage({ type: 'success', text: editing ? 'Employee updated.' : 'Employee added. Login details sent via email and SMS.' }) }}
        />
      )}
    </div>
  )
}

function BulkUploadPanel({ org, onDone }: { org: OrganizationData & { id: string }; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [bulkText, setBulkText] = useState('')
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')

  const downloadTemplate = () => {
    const headers = 'fullName,employeeId,phone,email,homeAddress,shiftTime,departmentId,pickupPreference,role'
    const example = 'John Doe,,0234567890,john@example.com,123 Main St,08:00,,,employee'
    const csv = `${headers}\n${example}\n`
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'employee_upload_template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target?.result as string
      const lines = text.split('\n').filter(Boolean)
      const dataLines = lines.slice(1).join('\n')
      setBulkText(dataLines)
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const parseCSV = () => {
    const lines = bulkText.trim().split('\n').filter(Boolean)
    return lines.map(line => {
      const cols = line.split(',').map(s => s.trim())
      return {
        fullName: cols[0] || '',
        employeeId: cols[1] || genId(),
        phone: cols[2] || '',
        email: cols[3] || '',
        homeAddress: cols[4] || '',
        shiftTime: cols[5] || '',
        departmentId: cols[6] || '',
        pickupPreference: cols[7] || '',
        role: (cols[8] || 'employee').toLowerCase(),
      }
    })
  }

  const handleBulk = async () => {
    const items = parseCSV()
    if (items.length === 0) return
    setSaving(true)
    setStatus(null)
    try {
      let created = 0
      let failed = 0
      const employeeItems: Omit<EmployeeData, 'id' | 'orgId' | 'createdAt' | 'isActive'>[] = []
      for (const item of items) {
        try {
          if (item.role === 'admin') {
            await callCreateOrgAdminUser({ orgId: org.id, fullName: item.fullName, email: item.email, phone: item.phone })
          } else {
            const pwd = genPassword()
            await callCreateEmployeeUser({ orgId: org.id, email: item.email, fullName: item.fullName, phone: item.phone, employeeId: item.employeeId, password: pwd })
            employeeItems.push({
              fullName: item.fullName, employeeId: item.employeeId,
              phone: item.phone, email: item.email,
              homeAddress: item.homeAddress, shiftTime: item.shiftTime,
              departmentId: item.departmentId, pickupPreference: item.pickupPreference,
            })
          }
          created++
        } catch { failed++ }
      }
      if (employeeItems.length > 0) {
        await bulkCreateEmployees(org.id, employeeItems)
      }
      setStatus({ type: failed > 0 ? 'error' : 'success', text: `${created} account(s) created.${failed > 0 ? ` ${failed} failed.` : ''}` })
      setBulkText('')
      setFileName('')
      onDone()
    } catch { setStatus({ type: 'error', text: 'Failed to upload.' }) }
    finally { setSaving(false) }
  }

  return (
    <div className="admin-card" style={{ flex: '1 1 320px', padding: 0 }}>
      <div onClick={() => setOpen(o => !o)} style={{ padding: '12px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, userSelect: 'none' }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="#008f37" strokeWidth="2" width="18" height="18"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" /></svg>
        <span style={{ fontWeight: 600, fontSize: '.9rem' }}>Bulk Upload CSV</span>
        <span style={{ marginLeft: 'auto', color: '#9ca3af', fontSize: '.8rem' }}>{open ? '▲' : '▼'}</span>
      </div>
      {open && (
        <div style={{ padding: '0 16px 16px' }}>
          <p style={{ fontSize: '.8rem', color: '#6b7280', marginBottom: 8 }}>
            Columns (in order): <code>fullName,employeeId,phone,email,homeAddress,shiftTime,departmentId,pickupPreference,role</code>
            &nbsp;(<em>role</em> = <code>employee</code> or <code>admin</code>)
          </p>

          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button className="admin-btn" onClick={downloadTemplate} style={{ background: '#f1f3f5', color: '#1a2332', border: '1px solid #e5e7eb', padding: '8px 16px', borderRadius: 8, cursor: 'pointer', fontSize: '.85rem' }}>
              Download Template
            </button>
            <button className="admin-btn" onClick={() => fileRef.current?.click()} style={{ background: '#f1f3f5', color: '#1a2332', border: '1px solid #e5e7eb', padding: '8px 16px', borderRadius: 8, cursor: 'pointer', fontSize: '.85rem' }}>
              Choose CSV File
            </button>
            <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} style={{ display: 'none' }} />
          </div>

          {fileName && (
            <div style={{ fontSize: '.8rem', color: '#6b7280', marginBottom: 6 }}>File: {fileName} — edit below or re-upload</div>
          )}

          <textarea value={bulkText} onChange={e => setBulkText(e.target.value)} rows={5} className="admin-input" style={{ minHeight: 80, fontSize: '.8rem', fontFamily: 'monospace' }} placeholder="John Doe,,0234567890,john@example.com,123 Main St,08:00,,,employee" />

          <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center' }}>
            <button className="admin-btn admin-btn-primary" onClick={handleBulk} disabled={saving || !bulkText.trim()} style={{ fontSize: '.85rem' }}>
              {saving ? 'Creating accounts...' : 'Upload'}
            </button>
            {bulkText.trim() && (
              <span style={{ fontSize: '.8rem', color: '#6b7280' }}>{parseCSV().length} row(s)</span>
            )}
          </div>

          {status && (
            <div style={{ padding: '8px 12px', borderRadius: 6, marginTop: 8, fontSize: '.8rem', background: status.type === 'success' ? '#d1fae5' : '#fee2e2', color: status.type === 'success' ? '#065f46' : '#991b1b' }}>
              {status.text}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function CreateAdminPanel({ org, onDone }: { org: OrganizationData & { id: string }; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ fullName: '', email: '', phone: '' })
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.fullName || !form.email) return
    setSaving(true)
    setStatus(null)
    try {
      await callCreateOrgAdminUser({ orgId: org.id, ...form })
      setStatus({ type: 'success', text: 'Admin account created. Login credentials sent via email and SMS.' })
      setForm({ fullName: '', email: '', phone: '' })
      onDone()
    } catch (err: any) {
      setStatus({ type: 'error', text: err.message || 'Failed to create admin.' })
    } finally { setSaving(false) }
  }

  return (
    <div className="admin-card" style={{ flex: '1 1 320px', padding: 0 }}>
      <div onClick={() => setOpen(o => !o)} style={{ padding: '12px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, userSelect: 'none' }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2" width="18" height="18"><path d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
        <span style={{ fontWeight: 600, fontSize: '.9rem' }}>Create Admin</span>
        <span style={{ marginLeft: 'auto', color: '#9ca3af', fontSize: '.8rem' }}>{open ? '▲' : '▼'}</span>
      </div>
      {open && (
        <div style={{ padding: '0 16px 16px' }}>
          <p style={{ fontSize: '.8rem', color: '#6b7280', marginBottom: 8 }}>Create an additional admin for your organization.</p>
          {status && (
            <div style={{ padding: '8px 12px', borderRadius: 6, marginBottom: 10, fontSize: '.8rem', background: status.type === 'success' ? '#d1fae5' : '#fee2e2', color: status.type === 'success' ? '#065f46' : '#991b1b' }}>
              {status.text}
            </div>
          )}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input className="admin-input" required value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} placeholder="Full Name" />
            <input className="admin-input" type="email" required value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="Email" />
            <input className="admin-input" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="Phone (optional)" />
            <button type="submit" className="admin-btn" disabled={saving} style={{ background: '#7c3aed', color: '#fff', border: 'none', padding: '10px 16px', borderRadius: 8, cursor: 'pointer', fontSize: '.85rem' }}>
              {saving ? 'Creating...' : 'Create Admin'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

export default OrgEmployees