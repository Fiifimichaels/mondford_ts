import { useState, useCallback, useEffect } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { DriverPortalContext } from '../../pages/driver/DriverPortal'
import { createVehicleReport, getVehicleReportsByDriver, type VehicleReportData } from '../../services/firestore'

function DriverVehicle() {
  const { driver, bus, org } = useOutletContext<DriverPortalContext>()
  const [vehicleForm, setVehicleForm] = useState({ title: '', description: '' })
  const [sendingVehicle, setSendingVehicle] = useState(false)
  const [vehicleMsg, setVehicleMsg] = useState('')
  const [vehicleReports, setVehicleReports] = useState<(VehicleReportData & { id: string })[]>([])

  const loadVehicleReports = useCallback(async () => {
    if (!driver?.id) return
    try {
      const reports = await getVehicleReportsByDriver(driver.id!)
      setVehicleReports(reports)
    } catch {}
  }, [driver])

  useEffect(() => {
    if (driver) loadVehicleReports()
  }, [driver, loadVehicleReports])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!driver || !bus || (!driver.orgId && !driver.routeId) || !vehicleForm.title || !vehicleForm.description) {
      setVehicleMsg('All fields are required.')
      return
    }
    setSendingVehicle(true)
    setVehicleMsg('')
    try {
      await createVehicleReport({
        driverId: driver.id!,
        driverName: driver.fullName,
        orgId: org?.id || driver.routeId || 'NONE',
        busId: bus.id!,
        busName: bus.title,
        title: vehicleForm.title,
        description: vehicleForm.description,
        status: 'Pending',
      })
      setVehicleMsg('Vehicle issue reported successfully.')
      setVehicleForm({ title: '', description: '' })
      loadVehicleReports()
    } catch {
      setVehicleMsg('Failed to submit report.')
    } finally { setSendingVehicle(false) }
  }

  return (
    <div>
      <div style={{
        background: '#fff', borderRadius: 14, padding: 24, marginBottom: 20,
        boxShadow: '0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04)',
      }}>
        <h3 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Report Vehicle Issue</h3>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: '.85rem', fontWeight: 500, marginBottom: 4, color: '#374151' }}>Title</label>
            <input className="admin-input" value={vehicleForm.title}
              onChange={e => setVehicleForm(p => ({ ...p, title: e.target.value }))} required
              placeholder="e.g. Engine noise, AC not working" />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: '.85rem', fontWeight: 500, marginBottom: 4, color: '#374151' }}>Description</label>
            <textarea className="admin-input" rows={3} value={vehicleForm.description}
              onChange={e => setVehicleForm(p => ({ ...p, description: e.target.value }))} required
              placeholder="Describe the issue in detail" />
          </div>
          <button type="submit" className="admin-btn admin-btn-primary" disabled={sendingVehicle}>
            {sendingVehicle ? 'Submitting...' : 'Submit Report'}
          </button>
          {vehicleMsg && (
            <div style={{
              marginTop: 8, padding: '8px 12px', borderRadius: 6, fontSize: '.8rem',
              background: vehicleMsg.includes('Failed') ? '#fee2e2' : '#d1fae5',
              color: vehicleMsg.includes('Failed') ? '#991b1b' : '#065f46',
            }}>{vehicleMsg}</div>
          )}
        </form>
      </div>

      {vehicleReports.length > 0 && (
        <div style={{
          background: '#fff', borderRadius: 14, overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04)',
        }}>
          <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e6ea', fontWeight: 600, fontSize: '.9rem' }}>
            Report History ({vehicleReports.length})
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.85rem' }}>
              <thead>
                <tr style={{ background: '#f9fafb' }}>
                  <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>#</th>
                  <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Date</th>
                  <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Title</th>
                  <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Bus</th>
                  <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {vehicleReports.map((r, i) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '10px 16px', color: '#9ca3af' }}>{i + 1}</td>
                    <td style={{ padding: '10px 16px', fontSize: '.85rem', color: '#6b7280' }}>
                      {r.createdAt?.toDate?.()?.toLocaleDateString() || '—'}
                    </td>
                    <td style={{ padding: '10px 16px', fontWeight: 500 }}>{r.title}</td>
                    <td style={{ padding: '10px 16px' }}>{r.busName}</td>
                    <td style={{ padding: '10px 16px' }}>
                      <span style={{
                        display: 'inline-block', padding: '2px 10px', borderRadius: 12, fontSize: '.75rem', fontWeight: 600,
                        background: r.status === 'Resolved' ? '#d1fae5' : r.status === 'In Progress' ? '#fef3c7' : '#fee2e2',
                        color: r.status === 'Resolved' ? '#065f46' : r.status === 'In Progress' ? '#92400e' : '#991b1b',
                      }}>{r.status}</span>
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

export default DriverVehicle