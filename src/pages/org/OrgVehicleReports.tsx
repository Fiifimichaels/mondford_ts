import { useState, useEffect } from 'react'
import { useOutletContext, Link } from 'react-router-dom'
import {
  getVehicleReportsByOrg, updateVehicleReportStatus,
  type OrganizationData, type VehicleReportData,
} from '../../services/firestore'

function OrgVehicleReports() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const [reports, setReports] = useState<(VehicleReportData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!org?.id) { setLoading(false); return }
    setLoading(true)
    getVehicleReportsByOrg(org.id).then(setReports).catch(() => {}).finally(() => setLoading(false))
  }, [org?.id])

  const handleStatus = async (id: string, status: VehicleReportData['status']) => {
    try {
      await updateVehicleReportStatus(id, status)
      setReports(prev => prev.map(r => r.id === id ? { ...r, status } as any : r))
    } catch { alert('Failed to update status.') }
  }

  const pending = reports.filter(r => r.status === 'Pending').length

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>Vehicle Reports {pending > 0 && <span style={{ fontSize: '.85rem', color: '#dc2626' }}>({pending} pending)</span>}</h2>
          <p style={{ color: '#6b7280', fontSize: '.85rem', margin: '4px 0 0' }}>Maintenance and issue reports from drivers.</p>
        </div>
        <Link to="/org/admin/drivers" className="admin-btn admin-btn-secondary" style={{ textDecoration: 'none' }}>Manage Drivers</Link>
      </div>

      <div className="admin-card" style={{ padding: 0 }}>
        {loading ? (
          <div className="admin-loading-inline"><div className="spinner" /><p>Loading reports...</p></div>
        ) : reports.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
            <p>No vehicle reports yet.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Driver</th>
                  <th>Bus</th>
                  <th>Issue</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.map(r => (
                  <tr key={r.id}>
                    <td data-label="Date" style={{ whiteSpace: 'nowrap', fontSize: '.85rem', color: '#6b7280' }}>
                      {r.createdAt?.toDate?.()?.toLocaleDateString() || '—'}
                    </td>
                    <td data-label="Driver" style={{ fontWeight: 500 }}>{r.driverName}</td>
                    <td data-label="Bus">{r.busName}</td>
                    <td data-label="Issue">
                      <strong>{r.title}</strong>
                      <div style={{ fontSize: '.8rem', color: '#6b7280', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.description}</div>
                    </td>
                    <td data-label="Status">
                      <span className="admin-status-badge" style={{
                        background: r.status === 'Resolved' ? '#d1fae5' : r.status === 'In Progress' ? '#fef3c7' : '#fee2e2',
                        color: r.status === 'Resolved' ? '#065f46' : r.status === 'In Progress' ? '#92400e' : '#991b1b',
                      }}>{r.status}</span>
                    </td>
                    <td data-label="Actions">
                      <div style={{ display: 'flex', gap: 6 }}>
                        {r.status === 'Pending' && (
                          <button className="admin-action-edit" onClick={() => handleStatus(r.id!, 'In Progress')}
                            style={{ color: '#d97706', fontWeight: 600, fontSize: '.8rem', border: 'none', background: 'none', cursor: 'pointer' }}>
                            In Progress
                          </button>
                        )}
                        {r.status !== 'Resolved' && (
                          <button className="admin-action-edit" onClick={() => handleStatus(r.id!, 'Resolved')}
                            style={{ color: '#16a34a', fontWeight: 600, fontSize: '.8rem', border: 'none', background: 'none', cursor: 'pointer' }}>
                            Resolve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default OrgVehicleReports
