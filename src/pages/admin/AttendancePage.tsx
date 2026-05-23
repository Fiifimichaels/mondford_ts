import { useState, useEffect } from 'react'
import { getAllUsers, getAllAttendance, snapshotToArray, type SystemUser, type AttendanceData } from '../../services/firestore'

function AttendancePage() {
  const [staffList, setStaffList] = useState<SystemUser[]>([])
  const [records, setRecords] = useState<AttendanceData[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedStaff, setSelectedStaff] = useState<string | null>(null)

  const today = new Date()
  const [month, setMonth] = useState(
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
  )

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const [userSnap, attSnap] = await Promise.all([
          getAllUsers(),
          getAllAttendance(month),
        ])
        setStaffList(userSnap.filter(u => u.role === 'super_admin'))
        setRecords(snapshotToArray<AttendanceData>(attSnap))
      } catch (err) {
        console.error('Failed to load attendance report:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [month])

  const getStaffRecords = (uid: string) =>
    records.filter(r => r.staffId === uid)

  const calcStats = (uid: string) => {
    const r = getStaffRecords(uid)
    return {
      present: r.filter(x => x.status === 'Present').length,
      absent: r.filter(x => x.status === 'Absent').length,
      late: r.filter(x => x.status === 'Late').length,
      total: r.length,
    }
  }

  const daysInMonth = () => {
    const [y, m] = month.split('-').map(Number)
    return new Date(y, m, 0).getDate()
  }

  const getDateRecords = (uid: string) => {
    const userRecords = getStaffRecords(uid).filter(r => r.date.startsWith(month))
    const days = daysInMonth()
    const result: { day: number; status?: string; date: string }[] = []
    for (let d = 1; d <= days; d++) {
      const dateStr = `${month}-${String(d).padStart(2, '0')}`
      const found = userRecords.find(r => r.date === dateStr)
      result.push({ day: d, date: dateStr, status: found?.status })
    }
    return result
  }

  const handleMonthChange = (delta: number) => {
    const [y, m] = month.split('-').map(Number)
    const d = new Date(y, m - 1 + delta, 1)
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h2 className="admin-page-title">Staff Attendance Report</h2>
          <p className="admin-page-desc">View attendance records for all staff members.</p>
        </div>
        <div className="admin-page-actions" style={{ gap: '8px' }}>
          <button className="admin-btn admin-btn-secondary" onClick={() => handleMonthChange(-1)}>← Prev</button>
          <span style={{ fontWeight: 600, padding: '0 8px' }}>{month}</span>
          <button className="admin-btn admin-btn-secondary" onClick={() => handleMonthChange(1)}>Next →</button>
        </div>
      </div>

      {loading ? (
        <div className="admin-loading">Loading attendance report...</div>
      ) : staffList.length === 0 ? (
        <div className="admin-empty-state"><p>No staff members found.</p></div>
      ) : (
        <div className="admin-table-card">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Staff</th>
                  <th>Email</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Late</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {staffList.map(staff => {
                  const stats = calcStats(staff.uid)
                  return (
                    <tr key={staff.uid}>
                      <td><strong>{staff.displayName || staff.email.split('@')[0]}</strong></td>
                      <td>{staff.email}</td>
                      <td><span className="admin-status-badge present">{stats.present}</span></td>
                      <td><span className="admin-status-badge absent">{stats.absent}</span></td>
                      <td><span className="admin-status-badge late">{stats.late}</span></td>
                      <td>{stats.total}</td>
                      <td>
                        <button
                          className="admin-btn admin-btn-sm"
                          onClick={() => setSelectedStaff(selectedStaff === staff.uid ? null : staff.uid)}
                        >
                          {selectedStaff === staff.uid ? 'Hide' : 'Details'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {selectedStaff && (
            <div style={{ marginTop: '24px' }}>
              <h3 style={{ marginBottom: '12px', fontSize: '1rem' }}>
                Daily Records — {staffList.find(s => s.uid === selectedStaff)?.displayName || selectedStaff}
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {getDateRecords(selectedStaff).map(({ day, date, status }) => (
                  <div
                    key={date}
                    style={{
                      width: '48px',
                      height: '48px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '8px',
                      fontSize: '.7rem',
                      fontWeight: 600,
                      background: !status ? '#f3f4f6' :
                        status === 'Present' ? '#d1fae5' :
                        status === 'Absent' ? '#fee2e2' : '#fef3c7',
                      color: !status ? '#9ca3af' :
                        status === 'Present' ? '#065f46' :
                        status === 'Absent' ? '#991b1b' : '#92400e',
                    }}
                  >
                    <span>{day}</span>
                    <span style={{ fontSize: '.55rem', marginTop: '2px' }}>
                      {status || '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default AttendancePage