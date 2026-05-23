import { useState, useEffect } from 'react'
import { auth } from '../../firebase'
import { requestLeave, getLeavesByStaff, getLeaveBalance, recalculateLeaveBalance, type LeaveData, type LeaveBalanceData, snapshotToArray } from '../../services/firestore'

function LeavesPage() {
  const [leaves, setLeaves] = useState<LeaveData[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [leaveBalance, setLeaveBalance] = useState<LeaveBalanceData | null>(null)

  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')

  const user = auth.currentUser

  const fetchLeaves = async () => {
    if (!user) return
    try {
      const [snap, balance] = await Promise.all([
        getLeavesByStaff(user.uid),
        getLeaveBalance(user.uid),
      ])
      const data = snapshotToArray<LeaveData>(snap)
      setLeaves(data)
      if (balance) {
        setLeaveBalance(balance)
      } else {
        await recalculateLeaveBalance(user.uid, user.email || '')
        const refreshed = await getLeaveBalance(user.uid)
        setLeaveBalance(refreshed)
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLeaves()
  }, [user])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    const leaveDays = Math.max(1, Math.ceil(
      (new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)
    ) + 1)
    if (leaveBalance && leaveBalance.allocatedDays - leaveBalance.usedDays < leaveDays) {
      setError(`Insufficient leave balance. You have ${Math.max(0, leaveBalance.allocatedDays - leaveBalance.usedDays)} days remaining but this request needs ${leaveDays} days.`)
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await requestLeave({
        staffId: user.uid,
        staffEmail: user.email || '',
        startDate,
        endDate,
        reason
      })
      setShowModal(false)
      setStartDate('')
      setEndDate('')
      setReason('')
      await fetchLeaves()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h2 className="admin-page-title">My Leaves</h2>
          <p className="admin-page-desc">Request time off and view your leave history.</p>
        </div>
        <div className="admin-page-actions">
          <button
            className="admin-btn admin-btn-primary"
            onClick={() => setShowModal(true)}
          >
            Request Leave
          </button>
        </div>
      </div>

      {error && <div className="admin-error-message">{error}</div>}

      {leaveBalance && (
        <div className="admin-card" style={{ marginBottom: '24px' }}>
          <div className="admin-card-body" style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', gap: '32px' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#2563eb' }}>{leaveBalance.allocatedDays}</div>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Allocated</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#059669' }}>{leaveBalance.usedDays}</div>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Used</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#7c3aed' }}>{Math.max(0, leaveBalance.allocatedDays - leaveBalance.usedDays)}</div>
              <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Remaining</div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ background: '#e2e8f0', borderRadius: '8px', height: '10px', overflow: 'hidden' }}>
                <div style={{
                  height: '100%',
                  width: `${Math.min(100, (leaveBalance.usedDays / leaveBalance.allocatedDays) * 100)}%`,
                  background: '#2563eb',
                  borderRadius: '8px',
                  transition: 'width 0.3s',
                }} />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="admin-table-card">
        {loading ? (
          <div className="admin-loading">Loading leave requests...</div>
        ) : leaves.length === 0 ? (
          <div className="admin-empty-state">
            <p>No leave requests found.</p>
          </div>
        ) : (
          <>
            <h2>Leave Requests ({leaves.length})</h2>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Start Date</th>
                    <th>End Date</th>
                    <th>Days</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Requested At</th>
                  </tr>
                </thead>
                <tbody>
                  {leaves.map((l) => {
                    const days = Math.max(1, Math.ceil(
                      (new Date(l.endDate).getTime() - new Date(l.startDate).getTime()) / (1000 * 60 * 60 * 24)
                    ) + 1)
                    return (
                      <tr key={l.id}>
                        <td>{new Date(l.startDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                        <td>{new Date(l.endDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                        <td><span className="admin-cell-time">{days}</span></td>
                        <td style={{ maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.reason}</td>
                        <td>
                          <span className={`admin-status-badge ${l.status.toLowerCase()}`}>
                            {l.status}
                          </span>
                        </td>
                        <td className="admin-cell-time">{l.createdAt?.toDate().toLocaleDateString() || '-'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {showModal && (
        <div className="admin-modal-overlay">
          <div className="admin-modal">
            <div className="admin-modal-header">
              <h3>Request Leave</h3>
              <button className="admin-modal-close" onClick={() => setShowModal(false)}>&times;</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label>Start Date</label>
                  <input
                    type="date"
                    className="admin-input"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </div>
                <div className="admin-form-group">
                  <label>End Date</label>
                  <input
                    type="date"
                    className="admin-input"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
                <div className="admin-form-group">
                  <label>Reason</label>
                  <textarea
                    className="admin-input"
                    rows={4}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Please provide a reason for your leave request..."
                    required
                  />
                </div>
                <div className="admin-modal-footer">
                  <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="admin-btn admin-btn-primary" disabled={submitting}>
                    {submitting ? 'Submitting...' : 'Submit Request'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default LeavesPage
