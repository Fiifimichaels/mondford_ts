import { useState, useEffect } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  getDepartmentsByOrg, createDepartment, updateDepartment, deleteDepartment, getOrgPlanLimits,
  type OrganizationData, type DepartmentData
} from '../../services/firestore'

function OrgDepartments() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const [loading, setLoading] = useState(true)
  const [departments, setDepartments] = useState<(DepartmentData & { id: string })[]>([])
  const [newName, setNewName] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [planLimits, setPlanLimits] = useState<{ departmentLimit: number; isFree: boolean } | null>(null)
  const [limitMsg, setLimitMsg] = useState('')

  const load = () => {
    if (org?.id) {
      setLoading(true)
      Promise.all([
        getDepartmentsByOrg(org.id).then(setDepartments),
        getOrgPlanLimits(org.id).then(setPlanLimits),
      ]).catch(() => {}).finally(() => setLoading(false))
    }
  }
  useEffect(load, [org?.id])

  const handleAdd = async () => {
    if (!newName.trim()) return
    if (planLimits && departments.length >= planLimits.departmentLimit) {
      setLimitMsg(`Department limit reached (${planLimits.departmentLimit}). ${planLimits.isFree ? 'Upgrade your subscription to create more departments.' : ''}`)
      return
    }
    setLimitMsg('')
    await createDepartment(org!.id, newName.trim())
    setNewName('')
    load()
  }

  const startEdit = (d: DepartmentData & { id: string }) => {
    setEditingId(d.id)
    setEditName(d.name)
  }

  const handleEdit = async (id: string) => {
    if (!editName.trim()) return
    await updateDepartment(id, { name: editName.trim() })
    setEditingId(null)
    setEditName('')
    load()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this department?')) return
    await deleteDepartment(id)
    load()
  }

  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  const toggleAll = () => {
    if (selected.size === departments.length) setSelected(new Set())
    else setSelected(new Set(departments.map(d => d.id!)))
  }

  const handleBulkDelete = async () => {
    if (selected.size === 0) return
    if (!confirm(`Delete ${selected.size} department${selected.size > 1 ? 's' : ''}?`)) return
    for (const id of selected) await deleteDepartment(id)
    setSelected(new Set())
    load()
  }

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading departments...</p></div>
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>Departments</h2>
          <p style={{ color: '#6b7280', fontSize: '.85rem', margin: '4px 0 0' }}>Manage your organization's departments.</p>
        </div>
      </div>

      <div className="admin-card" style={{ padding: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8, maxWidth: 400 }}>
          <input placeholder="New department name" value={newName} onChange={e => setNewName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleAdd() }}
            style={{ flex: 1, padding: '10px 12px', borderRadius: 8, border: '1.5px solid #d1d5db', fontSize: '.875rem' }} />
          <button className="admin-btn admin-btn-primary" onClick={handleAdd}>Add</button>
        </div>
        {limitMsg && (
          <div style={{ marginTop: 8, padding: '8px 12px', borderRadius: 6, fontSize: '.8rem', background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' }}>
            {limitMsg}
          </div>
        )}
        {planLimits?.isFree && (
          <div style={{ marginTop: 8, fontSize: '.78rem', color: '#6b7280' }}>
            Free plan: {departments.length}/{planLimits.departmentLimit} departments used
          </div>
        )}
      </div>

      <div className="admin-card" style={{ padding: 0 }}>
        {departments.length === 0 ? (
          <div className="admin-empty-state" style={{ padding: '40px 20px' }}>
            <p>No departments yet. Create one above.</p>
          </div>
        ) : (
          <>
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '16px 20px', borderBottom: '1px solid #e2e6ea',
            }}>
              <span style={{ fontWeight: 600, fontSize: '.9rem', color: '#1a2332' }}>
                All Departments ({departments.length})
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
                    <th style={{ width: 36 }}>
                      <input type="checkbox" checked={selected.size === departments.length && departments.length > 0}
                        onChange={toggleAll} />
                    </th>
                    <th style={{ width: 50 }}>#</th>
                    <th>Name</th>
                    <th style={{ width: 160 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map((d, i) => (
                    <tr key={d.id} style={{ background: selected.has(d.id!) ? 'rgba(0,143,55,.06)' : undefined }}>
                      <td onClick={e => e.stopPropagation()}>
                        <input type="checkbox" checked={selected.has(d.id!)} onChange={() => toggle(d.id!)} />
                      </td>
                      <td style={{ color: '#9ca3af', fontSize: '.85rem' }}>{i + 1}</td>
                      <td data-label="Name">
                        {editingId === d.id ? (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <input value={editName} onChange={e => setEditName(e.target.value)}
                              onKeyDown={e => { if (e.key === 'Enter') handleEdit(d.id); if (e.key === 'Escape') setEditingId(null) }}
                              style={{ flex: 1, padding: '6px 10px', borderRadius: 6, border: '1.5px solid #008f37', fontSize: '.85rem' }}
                              autoFocus />
                            <button className="admin-action-edit" onClick={() => handleEdit(d.id)} style={{ color: '#16a34a' }}>Save</button>
                            <button className="admin-action-edit" onClick={() => setEditingId(null)} style={{ color: '#6b7280' }}>Cancel</button>
                          </div>
                        ) : (
                          <span style={{ fontWeight: 500 }}>{d.name}</span>
                        )}
                      </td>
                      <td data-label="Actions">
                        <div className="admin-row-actions">
                          <button className="admin-action-edit" onClick={() => startEdit(d)}>Edit</button>
                          <button className="admin-action-delete" onClick={() => handleDelete(d.id)}>Delete</button>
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
    </div>
  )
}

export default OrgDepartments