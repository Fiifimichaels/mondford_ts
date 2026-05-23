import { useState, useEffect } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  getLeavesByOrg, updateLeaveStatus,
  type OrganizationData, type LeaveData,
} from '../../services/firestore'

function OrgLeaveApprovals() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const [leaves, setLeaves] = useState<(LeaveData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('Pending')

  useEffect(() => {
    if (!org?.id) { setLoading(false); return }
    setLoading(true)
    getLeavesByOrg(org.id).then(setLeaves).catch(() => {}).finally(() => setLoading(false))
  }, [org?.id])

  const handleAction = async (id: string, status: 'Approved' | 'Rejected') => {
    if (!confirm(`Are you sure you want to ${status.toLowerCase()} this leave request?`)) return
    try {
      await updateLeaveStatus(id, status)
      setLeaves(prev => prev.map(l => l.id === id ? { ...l, status } as any : l))
    } catch { alert('Failed to update leave status.') }
  }

  const filtered = filter === 'All' ? leaves : leaves.filter(l => l.status === filter)
  const counts = { Pending: leaves.filter(l => l.status === 'Pending').length, Approved: leaves.filter(l => l.status === 'Approved').length, Rejected: leaves.filter(l => l.status === 'Rejected').length }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>Leave Approvals</h2>
          <p style={{ color: '#6b7280', fontSize: '.85rem', margin: '4px 0 0' }}>Manage employee leave requests.</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {(['Pending', 'Approved', 'Rejected', 'All'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            style={{
              padding: '6px 16px', borderRadius: 8, border: '1px solid #d1d5db', cursor: 'pointer',
              background: filter === f ? '#008f37' : '#fff', color: filter === f ? '#fff' : '#374151',
              fontWeight: filter === f ? 600 : 400, fontSize: '.85rem',
            }}>
            {f} {f !== 'All' && `(${counts[f as keyof typeof counts] || 0})`}
          </button>
        ))}
      </div>

      <div className="admin-card" style={{ padding: 0 }}>
        {loading ? (
          <div className="admin-loading-inline"><div className="spinner" /><p>Loading leave requests...</p></div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
            <p>No {filter === 'All' ? '' : filter.toLowerCase()} leave requests.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(l => (
                  <tr key={l.id}>
                    <td data-label="Employee" style={{ fontWeight: 500 }}>{l.staffEmail}</td>
                    <td data-label="Start" style={{ whiteSpace: 'nowrap' }}>{l.startDate}</td>
                    <td data-label="End" style={{ whiteSpace: 'nowrap' }}>{l.endDate}</td>
                    <td data-label="Reason" style={{ maxWidth: 200 }}>{l.reason}</td>
                    <td data-label="Status">
                      <span className="admin-status-badge" style={{
                        background: l.status === 'Approved' ? '#d1fae5' : l.status === 'Rejected' ? '#fee2e2' : '#fef3c7',
                        color: l.status === 'Approved' ? '#065f46' : l.status === 'Rejected' ? '#991b1b' : '#92400e',
                      }}>{l.status}</span>
                    </td>
                    <td data-label="Actions">
                      {l.status === 'Pending' ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="admin-action-edit" onClick={() => handleAction(l.id, 'Approved')}
                            style={{ color: '#16a34a', fontWeight: 600 }}>Approve</button>
                          <button className="admin-action-delete" onClick={() => handleAction(l.id, 'Rejected')}
                            style={{ color: '#dc2626', fontWeight: 600 }}>Reject</button>
                        </div>
                      ) : (
                        <span style={{ color: '#9ca3af', fontSize: '.85rem' }}>—</span>
                      )}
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

export default OrgLeaveApprovals
