import { useState, useEffect } from 'react'
import { getCorporateHires, updateCorporateHireStatus, type CorporateHireData, snapshotToArray } from '../../services/firestore'

function CorporateHiresPage() {
  const [hires, setHires] = useState<CorporateHireData[]>([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const fetchHires = async () => {
    try {
      const snap = await getCorporateHires()
      const data = snapshotToArray<CorporateHireData>(snap)
      setHires(data)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHires()
  }, [])

  const handleStatusChange = async (hireId: string, status: 'Pending' | 'Contacted' | 'Completed' | 'Cancelled') => {
    setProcessingId(hireId)
    setError('')
    try {
      await updateCorporateHireStatus(hireId, status)
      await fetchHires()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setProcessingId(null)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1 className="admin-page-title">Corporate Bus Hires</h1>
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
          ) : hires.length === 0 ? (
            <div className="admin-empty-state">No corporate hire requests found.</div>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Contact</th>
                  <th>Date Needed</th>
                  <th>Buses</th>
                  <th>Status</th>
                  <th>Requested At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {hires.map((h) => (
                  <tr key={h.id}>
                    <td data-label="Company">
                      <div><strong>{h.companyName}</strong></div>
                      <div style={{ fontSize: '0.8rem', color: '#666' }}>{h.requirements.substring(0, 30)}...</div>
                    </td>
                    <td data-label="Contact">
                      <div>{h.contactPerson}</div>
                      <div style={{ fontSize: '0.8rem', color: '#666' }}>{h.phone} | {h.email}</div>
                    </td>
                    <td data-label="Date Needed">{h.dateNeeded}</td>
                    <td data-label="Buses">{h.busesNeeded}</td>
                    <td data-label="Status">
                      <span className={`admin-status-badge ${h.status.toLowerCase()}`}>
                        {h.status}
                      </span>
                    </td>
                    <td data-label="Requested At">{h.createdAt?.toDate().toLocaleDateString() || '-'}</td>
                    <td data-label="Actions">
                      <select 
                        value={h.status} 
                        onChange={(e) => handleStatusChange(h.id!, e.target.value as any)}
                        disabled={processingId === h.id}
                        className="admin-input"
                        style={{ padding: '0.25rem', width: 'auto', display: 'inline-block' }}
                      >
                        <option value="Pending">Pending</option>
                        <option value="Contacted">Contacted</option>
                        <option value="Completed">Completed</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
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

export default CorporateHiresPage
