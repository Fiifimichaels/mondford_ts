import { useState, useEffect } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  getDriversByOrg, getHireServiceById,
  type OrganizationData, type DriverData
} from '../../services/firestore'

function OrgDrivers() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const [drivers, setDrivers] = useState<(DriverData & { id: string })[]>([])
  const [buses, setBuses] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    (async () => {
      if (!org?.id) { setLoading(false); return }
      try {
        const d = await getDriversByOrg(org.id)
        setDrivers(d)
        const bm: Record<string, string> = {}
        await Promise.all(d.map(async dr => {
          if (dr.assignedBus && !bm[dr.assignedBus]) {
            const bus = await getHireServiceById(dr.assignedBus)
            if (bus) bm[bus.id!] = bus.title
          }
        }))
        setBuses(bm)
      } catch {} finally { setLoading(false) }
    })()
  }, [org?.id])

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>Drivers</h2>
          <p style={{ color: '#6b7280', fontSize: '.85rem', margin: '4px 0 0' }}>
            Drivers assigned to your organization by the system administrator.
          </p>
        </div>
      </div>

      <div className="admin-card" style={{ padding: 0 }}>
        {loading ? (
          <div className="admin-loading-inline"><div className="spinner" /><p>Loading drivers...</p></div>
        ) : drivers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>No drivers assigned yet. Contact the system administrator.</div>
        ) : (
          <>
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '16px 20px', borderBottom: '1px solid #e2e6ea',
            }}>
              <span style={{ fontWeight: 600, fontSize: '.9rem', color: '#1a2332' }}>
                All Drivers ({drivers.length})
              </span>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 50 }}>#</th>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>License</th>
                    <th>Assigned Bus</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {drivers.map((d, i) => (
                    <tr key={d.id}>
                      <td style={{ color: '#9ca3af', fontSize: '.85rem' }}>{i + 1}</td>
                      <td data-label="Name"><span style={{ fontWeight: 500 }}>{d.fullName}</span></td>
                      <td data-label="Phone">{d.phone}</td>
                      <td data-label="Email">{d.email || '—'}</td>
                      <td data-label="License" style={{ fontSize: '.85rem', color: '#6b7280' }}>{d.licenseNumber}</td>
                      <td data-label="Assigned Bus">
                        {d.assignedBus ? (
                          <span className="admin-status-badge" style={{ background: '#dbeafe', color: '#1e40af' }}>
                            {buses[d.assignedBus] || 'Bus #' + d.assignedBus.slice(0, 6)}
                          </span>
                        ) : (
                          <span style={{ color: '#9ca3af' }}>Unassigned</span>
                        )}
                      </td>
                      <td data-label="Status">
                        <span className="admin-status-badge" style={{
                          background: d.isActive ? '#d1fae5' : '#fee2e2',
                          color: d.isActive ? '#065f46' : '#991b1b',
                        }}>
                          {d.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default OrgDrivers