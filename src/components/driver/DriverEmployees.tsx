import { useOutletContext } from 'react-router-dom'
import type { DriverPortalContext } from '../../pages/driver/DriverPortal'

function DriverEmployees() {
  const { employees, org } = useOutletContext<DriverPortalContext>()

  return (
    <div style={{
      background: '#fff', borderRadius: 14, overflow: 'hidden',
      boxShadow: '0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04)',
    }}>
      <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e6ea', fontWeight: 600, fontSize: '.9rem' }}>
        Employees — {org?.name || ''} ({employees.length})
      </div>
      {employees.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
          <p>No employees found for your organization.</p>
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{
            width: '100%', borderCollapse: 'collapse', fontSize: '.85rem',
          }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>#</th>
                <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Name</th>
                <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Employee ID</th>
                <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Phone</th>
                <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Shift Time</th>
                <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Department</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((emp, i) => (
                <tr key={emp.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '10px 16px', color: '#9ca3af' }}>{i + 1}</td>
                  <td style={{ padding: '10px 16px', fontWeight: 500 }}>{emp.fullName}</td>
                  <td style={{ padding: '10px 16px' }}>{emp.employeeId || '—'}</td>
                  <td style={{ padding: '10px 16px' }}>{emp.phone}</td>
                  <td style={{ padding: '10px 16px' }}>{emp.shiftTime || '—'}</td>
                  <td style={{ padding: '10px 16px' }}>{emp.departmentId || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default DriverEmployees