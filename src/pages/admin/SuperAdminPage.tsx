import { useEffect, useState } from 'react'
import { getSystemAuditStats, updateSystemSetting, getSystemSetting, logActivity, type SystemSettingsData, type ActivityLogData } from '../../services/firestore'
import { auth } from '../../firebase'

function SuperAdminPage() {
  const [stats, setStats] = useState<any>(null)
  const [recentLogs, setRecentLogs] = useState<ActivityLogData[]>([])
  const [loading, setLoading] = useState(true)
  const [maintenanceMode, setMaintenanceMode] = useState(false)
  const [maintenanceMsg, setMaintenanceMsg] = useState('')
  const [maintenanceUpdatedBy, setMaintenanceUpdatedBy] = useState('')
  const [maintenanceUpdatedAt, setMaintenanceUpdatedAt] = useState<Date | null>(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => { if (!cancelled) setLoading(false) }, 15000)
    const load = async () => {
      try {
        const audit = await getSystemAuditStats()
        if (cancelled) return
        setStats(audit)
        setRecentLogs(audit.recentLogs.slice(0, 20))

        const settings = await getSystemSetting('maintenance') as (SystemSettingsData & { id: string }) | null
        if (cancelled) return
        if (settings) {
          setMaintenanceMode(settings.maintenanceMode || false)
          setMaintenanceMsg(settings.maintenanceMessage || '')
          setMaintenanceUpdatedBy(settings.updatedBy || '')
          setMaintenanceUpdatedAt(settings.updatedAt?.toDate() || null)
        }
      } catch (err) {
        console.error(err)
      } finally {
        if (!cancelled) { clearTimeout(timer); setLoading(false) }
      }
    }
    load()
    return () => { cancelled = true; clearTimeout(timer) }
  }, [])

  const handleToggleMaintenance = async () => {
    setSaving(true)
    setMsg('')
    try {
      const adminEmail = auth.currentUser?.email || ''
      const adminName = auth.currentUser?.email?.split('@')[0] || 'Super Admin'
      const newMode = !maintenanceMode

      const existing = await getSystemSetting('maintenance')
      if (existing) {
        await updateSystemSetting('maintenance', {
          maintenanceMode: newMode,
          maintenanceMessage: maintenanceMsg,
          updatedAt: new Date(),
          updatedBy: adminEmail,
        })
      } else {
        const { doc, setDoc, Timestamp } = await import('firebase/firestore')
        const { db } = await import('../../firebase')
        await setDoc(doc(db, 'settings', 'maintenance'), {
          maintenanceMode: newMode,
          maintenanceMessage: maintenanceMsg,
          updatedAt: Timestamp.now(),
          updatedBy: adminEmail,
        })
      }

      await logActivity({
        userName: adminName,
        userEmail: adminEmail,
        action: newMode ? 'Enable Maintenance' : 'Disable Maintenance',
        details: `${newMode ? 'Enabled' : 'Disabled'} maintenance mode${newMode ? `: ${maintenanceMsg}` : ''}`,
      })

      setMaintenanceMode(newMode)
      setMsg(newMode ? 'Maintenance mode enabled.' : 'Maintenance mode disabled.')
    } catch (err: any) {
      setMsg(err.message || 'Failed to update.')
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateMessage = async () => {
    setSaving(true)
    setMsg('')
    try {
      const adminEmail = auth.currentUser?.email || ''
      const existing = await getSystemSetting('maintenance')
      if (existing) {
        await updateSystemSetting('maintenance', {
          maintenanceMessage: maintenanceMsg,
          updatedAt: new Date(),
          updatedBy: adminEmail,
        })
      }
      await logActivity({
        userName: adminEmail.split('@')[0] || 'Super Admin',
        userEmail: adminEmail,
        action: 'Update Maintenance Message',
        details: `Updated maintenance message to: ${maintenanceMsg}`,
      })
      setMaintenanceUpdatedBy(adminEmail)
      setMaintenanceUpdatedAt(new Date())
      setMsg('Maintenance message updated.')
    } catch (err: any) {
      setMsg(err.message || 'Failed to update.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading system overview...</p></div>
  }

  const statCards = stats ? [
    { label: 'Total Users', value: stats.totalUsers, color: '#7c3aed' },
    { label: 'Super Admins', value: stats.superAdmins, color: '#dc2626' },
    { label: 'Org Admins', value: stats.orgAdmins, color: '#2563eb' },
    { label: 'Org Staff', value: stats.orgStaff, color: '#0891b2' },
    { label: 'Organizations', value: stats.organizations, color: '#059669' },
    { label: 'Bookings', value: stats.bookings, color: '#d97706' },
  ] : []

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Super Admin Panel</h1>
          <p className="admin-page-desc">System-wide administration, monitoring, and maintenance controls.</p>
        </div>
      </div>

      {msg && (
        <div className="admin-error-message" style={{
          background: msg.includes('Enabled') || msg.includes('Disabled') ? '#d1fae5' : '#fef2f2',
          borderColor: msg.includes('Enabled') || msg.includes('Disabled') ? '#a7f3d0' : '#fecaca',
          color: msg.includes('Enabled') || msg.includes('Disabled') ? '#065f46' : '#991b1b',
          marginBottom: '20px'
        }}>
          {msg}
        </div>
      )}

      <div className="overview-stats-grid">
        {statCards.map(s => (
          <div key={s.label} className="overview-stat-card">
            <span className="overview-stat-value" style={{ color: s.color }}>{s.value}</span>
            <span className="overview-stat-label">{s.label}</span>
          </div>
        ))}
      </div>

      <div className="admin-card" style={{ marginTop: '24px' }}>
        <div className="admin-card-header">
          <h3>Maintenance Mode</h3>
        </div>
        <div className="admin-card-body" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
            <label style={{ position: 'relative', display: 'inline-block', width: '48px', height: '26px' }}>
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={handleToggleMaintenance}
                disabled={saving}
                style={{ opacity: 0, width: 0, height: 0 }}
              />
              <span style={{
                position: 'absolute', cursor: 'pointer', top: 0, left: 0, right: 0, bottom: 0,
                borderRadius: '26px', background: maintenanceMode ? '#dc2626' : '#cbd5e1',
                transition: '0.3s',
              }}>
                <span style={{
                  position: 'absolute', content: '', height: '20px', width: '20px',
                  left: maintenanceMode ? '24px' : '3px', bottom: '3px',
                  backgroundColor: 'white', borderRadius: '50%', transition: '0.3s',
                }} />
              </span>
            </label>
            <div>
              <strong style={{ color: maintenanceMode ? '#dc2626' : '#1e293b' }}>
                {maintenanceMode ? 'Maintenance Mode Active' : 'Maintenance Mode Inactive'}
              </strong>
              <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '4px' }}>
                When enabled, the public site will show a maintenance message.
              </p>
            </div>
          </div>
          {maintenanceMode && (
            <div className="admin-form-group" style={{ marginTop: '12px' }}>
              <label>Maintenance Message (shown to users)</label>
              <textarea
                className="admin-input"
                rows={3}
                value={maintenanceMsg}
                onChange={e => setMaintenanceMsg(e.target.value)}
                placeholder="We are currently undergoing maintenance. Please check back shortly."
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
                <button
                  className="admin-btn admin-btn-primary"
                  onClick={handleUpdateMessage}
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Update Message'}
                </button>
                {maintenanceUpdatedBy && (
                  <span style={{ fontSize: '.8rem', color: '#6b7280' }}>
                    Last updated by {maintenanceUpdatedBy}
                    {maintenanceUpdatedAt && ` on ${maintenanceUpdatedAt.toLocaleDateString()} ${maintenanceUpdatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="admin-table-card" style={{ marginTop: '24px' }}>
        <h2>Recent System Activity ({recentLogs.length})</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>User</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {recentLogs.map((log, i) => (
                <tr key={log.id || i}>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <div className="admin-cell-name">{log.date}</div>
                    <div className="admin-cell-sub">{log.timestamp?.toDate().toLocaleTimeString()}</div>
                  </td>
                  <td>
                    <div className="admin-cell-name">{log.userName}</div>
                    <div className="admin-cell-sub">{log.userEmail}</div>
                  </td>
                  <td>
                    <span className={`admin-status admin-status-${
                      log.action.toLowerCase().includes('delete') || log.action.toLowerCase().includes('cancel') ? 'cancelled' :
                      log.action.toLowerCase().includes('create') || log.action.toLowerCase().includes('add') ? 'confirmed' :
                      'pending'
                    }`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="admin-cell-sub" style={{ maxWidth: 300, whiteSpace: 'pre-wrap' }}>
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default SuperAdminPage
