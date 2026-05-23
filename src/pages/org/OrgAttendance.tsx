import { useState, useEffect, useCallback } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  getEmployeesByOrg, getAttendanceByOrg, getAllAttendance,
  type OrganizationData, type EmployeeData, type AttendanceData
} from '../../services/firestore'

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

function OrgAttendance() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const now = new Date()
  const [monthOffset, setMonthOffset] = useState(0)
  const [employees, setEmployees] = useState<(EmployeeData & { id: string })[]>([])
  const [records, setRecords] = useState<(AttendanceData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  const d = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
  const monthPrefix = d.toISOString().slice(0, 7)
  const monthLabel = MONTHS[d.getMonth()] + ' ' + d.getFullYear()
  const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  const dayLabels = Array.from({ length: daysInMonth }, (_, i) => String(i + 1).padStart(2, '0'))

  const loadData = useCallback(async () => {
    if (!org?.id) { setLoading(false); return }
    setLoading(true)
    try {
      const [emps, snap] = await Promise.all([
        getEmployeesByOrg(org.id),
        // Try org-scoped query first (new records), fall back to filtering all
        getAttendanceByOrg(org.id, monthPrefix).catch(() => getAllAttendance(monthPrefix)),
      ])
      setEmployees(emps)
      const empIds = new Set(emps.map(e => e.id!))

      // For records that have orgId, use them directly. For legacy records without orgId, filter by employee IDs
      const allRecs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as AttendanceData & { id: string })
      // Include both org-tagged records AND records that belong to org employees (legacy support)
      const filtered = allRecs.filter(r => r.orgId === org.id || (!r.orgId && empIds.has(r.staffId)))
      setRecords(filtered)
    } catch (e) {
      // Fallback: fetch all and filter by employees
      try {
        const [emps, snap] = await Promise.all([
          getEmployeesByOrg(org.id),
          getAllAttendance(monthPrefix),
        ])
        setEmployees(emps)
        const empIds = new Set(emps.map(e => e.id!))
        const allRecs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as AttendanceData & { id: string })
        setRecords(allRecs.filter(r => empIds.has(r.staffId)))
      } catch {}
    } finally {
      setLoading(false)
    }
  }, [org?.id, monthPrefix])

  useEffect(() => { loadData() }, [loadData])

  const getStatus = (empId: string, day: string): AttendanceData | undefined => {
    const dateStr = `${monthPrefix}-${day}`
    return records.find(r => r.staffId === empId && r.date === dateStr)
  }

  const calcStats = (empId: string) => {
    const empRecs = records.filter(r => r.staffId === empId)
    return {
      present: empRecs.filter(r => r.status === 'Present').length,
      absent: empRecs.filter(r => r.status === 'Absent').length,
      late: empRecs.filter(r => r.status === 'Late').length,
      qr: empRecs.filter(r => r.scannedViaQr).length,
    }
  }

  const exportCSV = () => {
    const headers = ['Employee', 'Employee ID', 'Present', 'Absent', 'Late', 'QR Scans', ...dayLabels.map(d => `${monthPrefix}-${d}`)]
    const rows = employees.map(emp => {
      const stats = calcStats(emp.id!)
      const days = dayLabels.map(day => {
        const rec = getStatus(emp.id!, day)
        return rec ? rec.status.charAt(0) : '—'
      })
      return [emp.fullName, emp.employeeId || '', stats.present, stats.absent, stats.late, stats.qr, ...days]
    })
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `attendance-${monthPrefix}-${org.name?.replace(/\s+/g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const totalPresent = records.filter(r => r.status === 'Present').length
  const totalAbsent = records.filter(r => r.status === 'Absent').length
  const totalLate = records.filter(r => r.status === 'Late').length
  const totalQrScans = records.filter(r => r.scannedViaQr).length
  const attendanceRate = records.length > 0
    ? Math.round((totalPresent / (totalPresent + totalAbsent + totalLate)) * 100)
    : 0

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>Attendance Report</h2>
          <p style={{ color: '#6b7280', fontSize: '.85rem', margin: '4px 0 0' }}>Track employee attendance for your organization via QR code scanning.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="admin-btn admin-btn-secondary" onClick={() => setMonthOffset(o => o - 1)}
            style={{ padding: '6px 12px', fontSize: '.85rem' }}>← Prev</button>
          <span style={{ fontWeight: 600, fontSize: '.9rem', minWidth: 120, textAlign: 'center' }}>{monthLabel}</span>
          <button className="admin-btn admin-btn-secondary" onClick={() => setMonthOffset(o => o + 1)}
            style={{ padding: '6px 12px', fontSize: '.85rem' }}
            disabled={monthOffset >= 0}>Next →</button>
          <button className="admin-btn admin-btn-secondary"
            onClick={() => setViewMode(v => v === 'grid' ? 'list' : 'grid')}
            style={{ padding: '6px 12px', fontSize: '.85rem' }}>
            {viewMode === 'grid' ? '☰ List' : '⊞ Grid'}
          </button>
          {records.length > 0 && (
            <button className="admin-btn admin-btn-primary" onClick={exportCSV}
              style={{ padding: '6px 14px', fontSize: '.85rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
              Export CSV
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="admin-loading-inline"><div className="spinner" /><p>Loading attendance...</p></div>
      ) : employees.length === 0 ? (
        <div className="admin-card" style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
          <p>No employees yet. Add employees to track attendance.</p>
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 20 }}>
            <div className="admin-card" style={{ textAlign: 'center', padding: '16px', borderLeft: '4px solid #16a34a' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#16a34a' }}>{totalPresent}</div>
              <div style={{ fontSize: '.8rem', color: '#6b7280', marginTop: 2 }}>Present</div>
            </div>
            <div className="admin-card" style={{ textAlign: 'center', padding: '16px', borderLeft: '4px solid #dc2626' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#dc2626' }}>{totalAbsent}</div>
              <div style={{ fontSize: '.8rem', color: '#6b7280', marginTop: 2 }}>Absent</div>
            </div>
            <div className="admin-card" style={{ textAlign: 'center', padding: '16px', borderLeft: '4px solid #d97706' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#d97706' }}>{totalLate}</div>
              <div style={{ fontSize: '.8rem', color: '#6b7280', marginTop: 2 }}>Late</div>
            </div>
            <div className="admin-card" style={{ textAlign: 'center', padding: '16px', borderLeft: '4px solid #6366f1' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#6366f1' }}>{employees.length}</div>
              <div style={{ fontSize: '.8rem', color: '#6b7280', marginTop: 2 }}>Employees</div>
            </div>
            <div className="admin-card" style={{ textAlign: 'center', padding: '16px', borderLeft: '4px solid #0891b2' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0891b2' }}>{totalQrScans}</div>
              <div style={{ fontSize: '.8rem', color: '#6b7280', marginTop: 2 }}>QR Scans</div>
            </div>
            <div className="admin-card" style={{ textAlign: 'center', padding: '16px', borderLeft: '4px solid #008f37' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#008f37' }}>{attendanceRate}%</div>
              <div style={{ fontSize: '.8rem', color: '#6b7280', marginTop: 2 }}>Attendance Rate</div>
            </div>
          </div>

          {/* QR Flow Info Banner */}
          <div style={{
            background: 'linear-gradient(135deg, #eff6ff, #dbeafe)', border: '1px solid #bfdbfe',
            borderRadius: 10, padding: '14px 20px', marginBottom: 20,
            display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap'
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="1.5" width="28" height="28" style={{ flexShrink: 0 }}>
              <path d="M3 7V5a2 2 0 012-2h2M3 17v2a2 2 0 002 2h2M17 3h2a2 2 0 012 2v2M17 21h2a2 2 0 002-2v-2" />
              <rect x="7" y="7" width="10" height="10" rx="1" />
            </svg>
            <div>
              <div style={{ fontWeight: 600, fontSize: '.9rem', color: '#1e40af' }}>QR Code Attendance Flow</div>
              <div style={{ fontSize: '.8rem', color: '#3b82f6', marginTop: 2 }}>
                Driver generates QR code → Employee scans with their portal → Attendance auto-marked as Present
              </div>
            </div>
          </div>

          {viewMode === 'grid' ? (
            /* Grid View — Calendar style */
            <div className="admin-card" style={{ padding: 0 }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e6ea', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, fontSize: '.9rem', color: '#1a2332' }}>Monthly Attendance — {monthLabel}</span>
                <span style={{ fontSize: '.8rem', color: '#6b7280' }}>{records.length} records</span>
              </div>
              <div className="admin-table-wrap" style={{ overflowX: 'auto' }}>
                <table className="admin-table attendance-grid-table" style={{ minWidth: 600 }}>
                  <thead>
                    <tr>
                      <th style={{ minWidth: 140 }}>Employee</th>
                      <th style={{ minWidth: 40, color: '#16a34a' }}>P</th>
                      <th style={{ minWidth: 40, color: '#dc2626' }}>A</th>
                      <th style={{ minWidth: 38, color: '#d97706' }}>L</th>
                      <th style={{ minWidth: 38, color: '#0891b2' }}>QR</th>
                      {dayLabels.map(day => (
                        <th key={day} style={{
                          width: 30, padding: '8px 2px', fontSize: '.7rem', textAlign: 'center',
                          color: '#6b7280', fontWeight: 400,
                        }}>{day}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map(emp => {
                      const stats = calcStats(emp.id!)
                      return (
                        <tr key={emp.id}>
                          <td data-label="Employee" style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>
                            <div>{emp.fullName}</div>
                            <div style={{ fontSize: '.75rem', color: '#9ca3af' }}>{emp.employeeId || ''}</div>
                          </td>
                          <td style={{ color: '#16a34a', fontWeight: 600, textAlign: 'center' }}>{stats.present}</td>
                          <td style={{ color: '#dc2626', fontWeight: 600, textAlign: 'center' }}>{stats.absent}</td>
                          <td style={{ color: '#d97706', fontWeight: 600, textAlign: 'center' }}>{stats.late}</td>
                          <td style={{ color: '#0891b2', fontWeight: 600, textAlign: 'center' }}>{stats.qr}</td>
                          {dayLabels.map(day => {
                            const rec = getStatus(emp.id!, day)
                            return (
                              <td key={day} style={{
                                textAlign: 'center', padding: '6px 2px', fontSize: '.7rem',
                                background: !rec ? '#f9fafb' : rec.status === 'Present' ? '#d1fae5' : rec.status === 'Late' ? '#fef3c7' : '#fee2e2',
                                position: 'relative',
                              }}>
                                {rec ? (
                                  <span title={rec.scannedViaQr ? 'QR Scan' : 'Manual'}>
                                    {rec.status === 'Present' ? 'P' : rec.status === 'Late' ? 'L' : 'A'}
                                    {rec.scannedViaQr && <sup style={{ fontSize: '6px', color: '#0891b2' }}>QR</sup>}
                                  </span>
                                ) : '—'}
                              </td>
                            )
                          })}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* List View — Recent records */
            <div className="admin-card" style={{ padding: 0 }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e6ea', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, fontSize: '.9rem', color: '#1a2332' }}>Recent Records — {monthLabel}</span>
                <span style={{ fontSize: '.8rem', color: '#6b7280' }}>{records.length} records</span>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Method</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.slice().sort((a, b) => b.date.localeCompare(a.date)).map(r => {
                      const emp = employees.find(e => e.id === r.staffId)
                      return (
                        <tr key={r.id}>
                          <td style={{ fontWeight: 500 }}>
                            <div>{emp?.fullName || r.staffEmail}</div>
                            <div style={{ fontSize: '.75rem', color: '#9ca3af' }}>{emp?.employeeId || ''}</div>
                          </td>
                          <td data-label="Date">{r.date}</td>
                          <td data-label="Status">
                            <span className="admin-status-badge" style={{
                              background: r.status === 'Present' ? '#d1fae5' : r.status === 'Late' ? '#fef3c7' : '#fee2e2',
                              color: r.status === 'Present' ? '#065f46' : r.status === 'Late' ? '#92400e' : '#991b1b',
                            }}>
                              {r.status}
                            </span>
                          </td>
                          <td data-label="Method">
                            {r.scannedViaQr ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '.8rem', color: '#0891b2', fontWeight: 600 }}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12">
                                  <path d="M3 7V5a2 2 0 012-2h2M3 17v2a2 2 0 002 2h2M17 3h2a2 2 0 012 2v2M17 21h2a2 2 0 002-2v-2" />
                                  <rect x="7" y="7" width="10" height="10" rx="1" />
                                </svg>
                                QR Scan
                              </span>
                            ) : (
                              <span style={{ fontSize: '.8rem', color: '#6b7280' }}>Manual</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default OrgAttendance