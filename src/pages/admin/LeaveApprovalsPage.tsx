import { useState, useEffect } from 'react'
import { getAllPendingLeaves, updateLeaveStatus, type LeaveData, snapshotToArray } from '../../services/firestore'

function LeaveApprovalsPage() {
  const [leaves, setLeaves] = useState<LeaveData[]>([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const fetchLeaves = async () => {
    try {
      const snap = await getAllPendingLeaves()
      const data = snapshotToArray<LeaveData>(snap)
      setLeaves(data)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLeaves()
  }, [])

  const handleAction = async (leaveId: string, status: 'Approved' | 'Rejected') => {
    setProcessingId(leaveId)
    setError('')
    try {
      await updateLeaveStatus(leaveId, status)
      await fetchLeaves()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setProcessingId(null)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1 className="admin-page-title">Leave Approvals</h1>
      </div>

      {error && (
        <div className="admin-error-message" style={{ color: 'red', marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      <div className="admin-card">
        <div className="admin-table-wrapper">
          {loading ? (
            <div className="admin-loading" style={{ padding: '2rem' }}>Loading...</div>
          ) : leaves.length === 0 ? (
            <div className="admin-empty-state">No pending leave requests.</div>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Staff Email</th>
                  <th>Dates</th>
                  <th>Reason</th>
                  <th>Requested At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {leaves.map((l) => (
                  <tr key={l.id}>
                    <td>{l.staffEmail}</td>
                    <td>{l.startDate} to {l.endDate}</td>
                    <td>{l.reason}</td>
                    <td>{l.createdAt?.toDate().toLocaleDateString() || '-'}</td>
                    <td>
                      <div className="admin-actions" style={{ gap: '0.5rem', display: 'flex' }}>
                        <button 
                          className="admin-btn admin-btn-primary" 
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                          onClick={() => handleAction(l.id!, 'Approved')}
                          disabled={processingId === l.id}
                        >
                          Approve
                        </button>
                        <button 
                          className="admin-btn admin-btn-secondary" 
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                          onClick={() => handleAction(l.id!, 'Rejected')}
                          disabled={processingId === l.id}
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}

export default LeaveApprovalsPage
