import { useEffect, useState } from 'react'
import { getActivityLogs, snapshotToArray, type ActivityLogData } from '../../services/firestore'

function ActivityLogsPage() {
  const [logs, setLogs] = useState<ActivityLogData[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  const fetchLogs = async () => {
    try {
      const snap = await getActivityLogs(200)
      const data = snapshotToArray<ActivityLogData>(snap)
      setLogs(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchLogs() }, [])

  const filtered = filter === 'all'
    ? logs
    : logs.filter(l => l.action.toLowerCase().includes(filter.toLowerCase()))

  const actionTypes = [...new Set(logs.map(l => l.action))]

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading activity logs...</p></div>
  }

  return (
    <div className="admin-page-container">
      <div className="admin-page-header">
        <div>
          <h2>Activity Logs</h2>
          <p>Monitor all administrative actions and system events.</p>
        </div>
        <div className="admin-filter-group">
          <button
            className={`admin-filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All
            <span className="admin-filter-count">{logs.length}</span>
          </button>
          {actionTypes.slice(0, 6).map(a => (
            <button
              key={a}
              className={`admin-filter-btn ${filter === a ? 'active' : ''}`}
              onClick={() => setFilter(a)}
            >
              {a}
              <span className="admin-filter-count">{logs.filter(l => l.action === a).length}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="admin-card">
          <div className="admin-card-body" style={{ textAlign: 'center', padding: '64px 24px', color: '#64748b' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ width: '48px', height: '48px', margin: '0 auto 16px', opacity: 0.5 }}>
              <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3 style={{ color: '#1e293b', fontSize: '1.25rem', marginBottom: '8px', fontWeight: 600 }}>No Activity Logs Found</h3>
            <p>System activity, logins, and settings changes will appear here.</p>
          </div>
        </div>
      ) : (
        <div className="admin-table-card">
          <h2>{filter === 'all' ? 'All Activities' : filter} ({filtered.length})</h2>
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
                {filtered.map((log, i) => (
                  <tr key={log.id || i}>
                    <td data-label="Date & Time" style={{ whiteSpace: 'nowrap' }}>
                      <div className="admin-cell-name">{log.date}</div>
                      <div className="admin-cell-sub">{log.timestamp?.toDate().toLocaleTimeString()}</div>
                    </td>
                    <td data-label="User">
                      <div className="admin-cell-name">{log.userName}</div>
                      <div className="admin-cell-sub">{log.userEmail}</div>
                    </td>
                    <td data-label="Action">
                      <span className={`admin-status admin-status-${log.action.toLowerCase().includes('delete') || log.action.toLowerCase().includes('cancel') ? 'cancelled' : log.action.toLowerCase().includes('create') || log.action.toLowerCase().includes('add') ? 'confirmed' : 'pending'}`}>
                        {log.action}
                      </span>
                    </td>
                    <td data-label="Details" className="admin-cell-sub" style={{ maxWidth: 300, whiteSpace: 'pre-wrap' }}>
                      {log.details}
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

export default ActivityLogsPage
