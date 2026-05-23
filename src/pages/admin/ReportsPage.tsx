import { useState } from 'react'
import { getCollectionDocs, getAllUsers, snapshotToArray } from '../../services/firestore'

const REPORT_TYPES = [
  { 
    id: 'bookings', 
    label: 'Bookings', 
    icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
    color: '#2563eb',
    desc: 'Passenger booking history, payment status, and travel dates.'
  },
  { 
    id: 'attendance', 
    label: 'Staff Attendance', 
    icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
    color: '#059669',
    desc: 'Daily check-in/out records for staff and administrators.'
  },
  { 
    id: 'leaves', 
    label: 'Staff Leaves', 
    icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
    color: '#7c3aed',
    desc: 'Leave requests, approval status, and duration.'
  },
  { 
    id: 'corporate_hires', 
    label: 'Corporate Hires', 
    icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1',
    color: '#ea580c',
    desc: 'Corporate bus hiring requests and service details.'
  },
]

function ReportsPage() {
  const [reportType, setReportType] = useState('bookings')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')
    
    if (!startDate || !endDate) {
      setError('Please select both start and end dates.')
      setLoading(false)
      return
    }

    try {
      const [snap, userSnap] = await Promise.all([
        getCollectionDocs(reportType),
        getAllUsers()
      ])
      const data = snapshotToArray<any>(snap)
      const users = userSnap

      // Filter data based on date
      const filteredData = data.filter((item: any) => {
        let itemDateStr = ''
        if (reportType === 'bookings') itemDateStr = item.date
        else if (reportType === 'attendance') itemDateStr = item.date
        else if (reportType === 'leaves' || reportType === 'corporate_hires') {
          if (item.createdAt?.toDate) itemDateStr = item.createdAt.toDate().toISOString().split('T')[0]
          else if (item.startDate) itemDateStr = item.startDate
          else if (item.dateNeeded) itemDateStr = item.dateNeeded
        }
        if (!itemDateStr) return false
        return itemDateStr >= startDate && itemDateStr <= endDate
      })

      if (filteredData.length === 0) {
        setError('No records found for the selected date range.')
        setLoading(false)
        return
      }

      // Prepare enriched data for CSV
      let enrichedData = filteredData
      if (reportType === 'attendance' || reportType === 'leaves') {
        enrichedData = filteredData.map(item => {
          const user = users.find(u => u.uid === (item.staffId || item.userId))
          return {
            ...item,
            staffName: user?.displayName || user?.email?.split('@')[0] || 'Unknown',
            staffEmail: user?.email || 'N/A',
            role: user?.role || 'N/A'
          }
        })
      }

      // Convert to CSV
      const baseKeys = Object.keys(enrichedData[0])
      const headers = baseKeys.filter(k => 
        !['createdAt', 'markedAt', 'id', 'uid', 'staffId', 'userId', 'adminUid', 'orgId'].includes(k)
      )
      
      const prioritizedHeaders = ['staffName', 'staffEmail', 'date', 'status', 'type', 'reason', ...headers.filter(h => !['staffName', 'staffEmail', 'date', 'status', 'type', 'reason'].includes(h))]
      const finalHeaders = prioritizedHeaders.filter(h => headers.includes(h))
      
      const csvRows = []
      csvRows.push(finalHeaders.join(','))
      
      for (const row of enrichedData) {
        const values = finalHeaders.map(header => {
          let val = row[header]
          // Handle Firebase Timestamps
          if (val && typeof val === 'object' && val !== null && 'seconds' in val) {
            val = new Date(val.seconds * 1000).toLocaleString()
          }
          const strVal = String(val ?? '').replace(/"/g, '""')
          return `"${strVal}"`
        })
        csvRows.push(values.join(','))
      }
      
      const csvString = csvRows.join('\n')
      
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `${reportType}_report_${startDate}_to_${endDate}.csv`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      setSuccess(`Successfully exported ${enrichedData.length} records to CSV.`)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const selectedReport = REPORT_TYPES.find(r => r.id === reportType)

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Operational Reports</h1>
          <p className="admin-page-desc">Generate and export detailed operational data for audit and analysis.</p>
        </div>
      </div>

      <div className="reports-layout">
        <div className="reports-sidebar">
          <div className="admin-card no-padding">
            <div className="reports-type-list">
              {REPORT_TYPES.map(type => (
                <button 
                  key={type.id}
                  className={`report-type-btn ${reportType === type.id ? 'active' : ''}`}
                  onClick={() => { setReportType(type.id); setError(''); setSuccess(''); }}
                >
                  <div className="report-type-icon" style={{ backgroundColor: `${type.color}15`, color: type.color }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d={type.icon} />
                    </svg>
                  </div>
                  <div className="report-type-info">
                    <span className="report-type-label">{type.label}</span>
                    <span className="report-type-desc">{type.desc}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="reports-main">
          <div className="admin-card">
            <div className="report-header-preview">
              <div className="report-preview-icon" style={{ backgroundColor: `${selectedReport?.color}15`, color: selectedReport?.color }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d={selectedReport?.icon} />
                </svg>
              </div>
              <div>
                <h2>{selectedReport?.label} Configuration</h2>
                <p>Select your preferred date range to filter the data.</p>
              </div>
            </div>

            {error && (
              <div className="admin-error-message" style={{ marginBottom: '1.5rem' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18" style={{ marginRight: 8 }}>
                  <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                {error}
              </div>
            )}
            
            {success && (
              <div className="admin-success-message" style={{ marginBottom: '1.5rem', background: '#dcfce7', color: '#166534', padding: '12px', borderRadius: '8px', display: 'flex', alignItems: 'center' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18" style={{ marginRight: 8 }}>
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {success}
              </div>
            )}

            <form onSubmit={handleExport} className="report-config-form">
              <div className="report-date-grid">
                <div className="admin-form-group">
                  <label>Start Date</label>
                  <div className="input-with-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                    </svg>
                    <input type="date" className="admin-input" required value={startDate} onChange={e => setStartDate(e.target.value)} />
                  </div>
                </div>
                
                <div className="admin-form-group">
                  <label>End Date</label>
                  <div className="input-with-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                    </svg>
                    <input type="date" className="admin-input" required value={endDate} onChange={e => setEndDate(e.target.value)} />
                  </div>
                </div>
              </div>

              <div className="report-actions">
                <button type="submit" className="admin-btn admin-btn-primary report-submit-btn" disabled={loading}>
                  {loading ? (
                    <div className="spinner-small" />
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
                    </svg>
                  )}
                  {loading ? 'Processing Data...' : `Export ${selectedReport?.label} to CSV`}
                </button>
              </div>
            </form>

            <div className="report-notice">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                <path d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p>Generated reports are downloaded directly to your device as .csv files, which can be opened in Excel or Google Sheets.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ReportsPage
