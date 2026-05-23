import { useEffect, useState } from 'react'
import { getAllRolePermissions, setRolePermissions, logActivity, type SystemPermission, type UserRole } from '../../services/firestore'
import { auth } from '../../firebase'

const allPermissions: { key: SystemPermission; label: string }[] = [
  { key: 'manage_users', label: 'Manage Users' },
  { key: 'manage_bookings', label: 'Manage Bookings' },
  { key: 'manage_routes', label: 'Manage Routes' },
  { key: 'manage_schedules', label: 'Manage Schedules' },
  { key: 'manage_organizations', label: 'Manage Organizations' },
  { key: 'manage_subscriptions', label: 'Manage Subscriptions' },
  { key: 'manage_buses', label: 'Manage Buses' },
  { key: 'manage_drivers', label: 'Manage Drivers' },
  { key: 'manage_cities', label: 'Manage Cities' },
  { key: 'manage_terminals', label: 'Manage Terminals' },
  { key: 'manage_sms', label: 'Manage SMS' },
  { key: 'manage_contacts', label: 'Manage Web Contacts' },
  { key: 'manage_reports', label: 'View Reports' },
  { key: 'manage_settings', label: 'Manage Settings' },
  { key: 'manage_leaves', label: 'Manage Leaves' },
  { key: 'manage_attendance', label: 'Manage Attendance' },
  { key: 'manage_roles', label: 'Manage Roles & Permissions' },
  { key: 'view_activity_logs', label: 'View Activity Logs' },
  { key: 'manage_corporate_hires', label: 'Manage Corporate Hires' },
]

const roles: { key: UserRole; label: string; color: string }[] = [
  { key: 'super_admin', label: 'Super Admin', color: '#dc2626' },
  { key: 'admin', label: 'Org Admin', color: '#2563eb' },
]

function RolePermissionsPage() {
  const [permissions, setPermissions] = useState<Record<string, SystemPermission[]>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [dirty, setDirty] = useState(false)

  const loadPermissions = async () => {
    try {
      const result = await getAllRolePermissions()
      setPermissions(result)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadPermissions() }, [])

  const togglePermission = (role: string, perm: SystemPermission) => {
    setPermissions(prev => {
      const current = prev[role] || []
      const updated = current.includes(perm)
        ? current.filter(p => p !== perm)
        : [...current, perm]
      return { ...prev, [role]: updated }
    })
    setDirty(true)
  }

  const toggleAllForRole = (role: string, value: boolean) => {
    setPermissions(prev => ({
      ...prev,
      [role]: value ? allPermissions.map(p => p.key) : [],
    }))
    setDirty(true)
  }

  const handleSave = async () => {
    setSaving(true)
    setMsg('')
    try {
      const adminEmail = auth.currentUser?.email || ''
      const adminName = auth.currentUser?.email?.split('@')[0] || 'Admin'
      for (const role of roles) {
        await setRolePermissions(role.key, permissions[role.key] || [])
      }
      await logActivity({
        userName: adminName,
        userEmail: adminEmail,
        action: 'Update Role Permissions',
        details: 'Updated role permission matrix',
      })
      setMsg('Permissions saved successfully.')
      setDirty(false)
    } catch (err: any) {
      setMsg(err.message || 'Failed to save.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading permissions...</p></div>
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Role Permissions</h1>
          <p className="admin-page-desc">Control what each role can access in the admin panel.</p>
        </div>
        <div className="admin-page-actions">
          <button
            className="admin-btn admin-btn-primary"
            onClick={handleSave}
            disabled={saving || !dirty}
          >
            {saving ? 'Saving...' : 'Save Permissions'}
          </button>
        </div>
      </div>

      {msg && (
        <div className="admin-error-message" style={{
          background: msg.includes('success') ? '#d1fae5' : '#fef2f2',
          borderColor: msg.includes('success') ? '#a7f3d0' : '#fecaca',
          color: msg.includes('success') ? '#065f46' : '#991b1b',
          marginBottom: '20px'
        }}>
          {msg}
        </div>
      )}

      <div className="admin-card">
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ minWidth: '200px' }}>Permission</th>
                {roles.map(r => (
                  <th key={r.key} style={{ textAlign: 'center' }}>
                    <div style={{ color: r.color, fontWeight: 700 }}>{r.label}</div>
                    <div style={{ fontSize: '0.75rem', marginTop: '4px' }}>
                      <button
                        className="admin-btn admin-btn-sm"
                        style={{ fontSize: '0.7rem', padding: '2px 6px' }}
                        onClick={() => toggleAllForRole(r.key, !(permissions[r.key] || []).length)}
                      >
                        {(permissions[r.key] || []).length === 0 ? 'Select All' : 'Deselect All'}
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {allPermissions.map(p => (
                <tr key={p.key}>
                  <td style={{ fontWeight: 500 }}>{p.label}</td>
                  {roles.map(r => {
                    const enabled = (permissions[r.key] || []).includes(p.key)
                    return (
                      <td key={r.key} style={{ textAlign: 'center' }}>
                        <label style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={() => togglePermission(r.key, p.key)}
                            style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                          />
                        </label>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default RolePermissionsPage
