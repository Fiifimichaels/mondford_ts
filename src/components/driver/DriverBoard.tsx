import { useState, useCallback, useEffect, useRef } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { DriverPortalContext } from '../../pages/driver/DriverPortal'
import { getAttendanceByDriver, getBookingsByRouteAndDate, type EmployeeData, type BookingData } from '../../services/firestore'

function DriverBoard() {
  const { driver, employees, employeeMap, route } = useOutletContext<DriverPortalContext>()
  const [boardDate, setBoardDate] = useState(new Date().toISOString().split('T')[0])
  const [boardedEmployees, setBoardedEmployees] = useState<{ employee: EmployeeData & { id: string }; scannedAt?: Date; rawEmpId: string }[]>([])
  const [bookingPassengers, setBookingPassengers] = useState<(BookingData & { id: string })[]>([])
  const [loadingBoard, setLoadingBoard] = useState(false)
  const [boardError, setBoardError] = useState('')
  const [qrRecordsCount, setQrRecordsCount] = useState(0)
  const loadRef = useRef(0)

  const today = new Date().toISOString().split('T')[0]
  const isRouteDriver = !!driver?.routeId

  const loadBoard = useCallback(async () => {
    if (!driver?.id) return
    const loadId = ++loadRef.current
    setLoadingBoard(true)
    setBoardError('')
    setQrRecordsCount(0)
    try {
      if (isRouteDriver && driver.routeId) {
        const bookings = await getBookingsByRouteAndDate(driver.routeId, boardDate)
        if (loadId !== loadRef.current) return
        const paid = bookings.filter(b =>
          b.paymentStatus === 'paid' && b.status !== 'cancelled'
        )
        setBookingPassengers(paid)
        setBoardedEmployees([])
      } else {
        const records = await getAttendanceByDriver(driver.id!, boardDate)
        if (loadId !== loadRef.current) return
        setQrRecordsCount(records.length)
        const boarded: typeof boardedEmployees = []
        for (const r of records) {
          const emp = employeeMap.get(r.employeeId)
          if (emp) {
            boarded.push({ employee: emp, scannedAt: r.scannedAt?.toDate(), rawEmpId: r.employeeId })
          } else {
            boarded.push({
              employee: { id: r.employeeId, fullName: 'Unknown', phone: '—', email: '', homeAddress: '', employeeId: r.employeeId, orgId: driver.orgId || '', departmentId: '', shiftTime: '', isActive: true, createdAt: null as never },
              scannedAt: r.scannedAt?.toDate(),
              rawEmpId: r.employeeId,
            })
          }
        }
        setBoardedEmployees(boarded)
        setBookingPassengers([])
      }
    } catch (err: any) {
      if (loadId === loadRef.current) {
        setBoardError(err.message || 'Failed to load boarding manifest.')
      }
    } finally {
      if (loadId === loadRef.current) {
        setLoadingBoard(false)
      }
    }
  }, [driver, boardDate, employeeMap, isRouteDriver])

  useEffect(() => {
    if (driver) loadBoard()
  }, [boardDate, driver, loadBoard])

  return (
    <div style={{
      background: '#fff', borderRadius: 14, overflow: 'hidden',
      boxShadow: '0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04)',
    }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        flexWrap: 'wrap', gap: 12, padding: '14px 20px',
        borderBottom: '1px solid #e2e6ea',
      }}>
        <span style={{ fontWeight: 600, fontSize: '.9rem' }}>
          {isRouteDriver ? 'Passenger Manifest' : 'Boarding Manifest'}
        </span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {isRouteDriver && route && (
            <span style={{ fontSize: '.8rem', color: '#6b7280', fontWeight: 500 }}>
              {route.from} → {route.to}
            </span>
          )}
          <input type="date" value={boardDate}
            onChange={e => setBoardDate(e.target.value)} max={today}
            style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: '.85rem' }} />
          <button className="admin-btn admin-btn-secondary" onClick={loadBoard} disabled={loadingBoard}
            style={{ padding: '6px 14px', fontSize: '.85rem' }}>
            {loadingBoard ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {boardError && (
        <div style={{ padding: '12px 20px', background: '#fee2e2', color: '#991b1b', fontSize: '.85rem', borderBottom: '1px solid #fecaca' }}>
          {boardError}
        </div>
      )}

      {isRouteDriver ? (
        <>
          <div style={{ padding: '12px 20px', borderBottom: '1px solid #e2e6ea', fontSize: '.85rem', color: '#6b7280' }}>
            <strong>{bookingPassengers.length}</strong> passenger{bookingPassengers.length !== 1 ? 's' : ''} booked & paid
            {boardDate === today ? ' today' : ` on ${boardDate}`}
          </div>
          {bookingPassengers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#6b7280', fontSize: '.85rem' }}>
              No paid bookings for this date.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.85rem' }}>
                <thead>
                  <tr style={{ background: '#f9fafb' }}>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>#</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Passenger</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Email</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Phone</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Seat</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {bookingPassengers.map((p, i) => (
                    <tr key={p.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '10px 16px', color: '#9ca3af' }}>{i + 1}</td>
                      <td style={{ padding: '10px 16px', fontWeight: 500 }}>{p.passengerName}</td>
                      <td style={{ padding: '10px 16px', fontSize: '.8rem' }}>{p.email}</td>
                      <td style={{ padding: '10px 16px' }}>{p.phone}</td>
                      <td style={{ padding: '10px 16px' }}>{p.seatNumber || '—'}</td>
                      <td style={{ padding: '10px 16px' }}>
                        <span style={{
                          display: 'inline-block', padding: '2px 10px', borderRadius: 12, fontSize: '.75rem', fontWeight: 600,
                          background: p.paymentStatus === 'paid' ? '#d1fae5' : '#fee2e2',
                          color: p.paymentStatus === 'paid' ? '#065f46' : '#991b1b',
                        }}>{p.paymentStatus || 'unpaid'}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <>
          <div style={{ padding: '12px 20px', borderBottom: '1px solid #e2e6ea', fontSize: '.85rem', color: '#6b7280' }}>
            <strong>{boardedEmployees.length}</strong> of <strong>{employees.length}</strong> employees checked in
            {boardDate === today ? ' today' : ` on ${boardDate}`}
            {qrRecordsCount > 0 && (
              <span style={{ marginLeft: 12, color: '#6b7280' }}>
                ( {qrRecordsCount} QR scan{qrRecordsCount !== 1 ? 's' : ''} found )
              </span>
            )}
          </div>

          {boardedEmployees.length > 0 && (
            <div style={{ padding: '12px 20px', borderBottom: '1px solid #e2e6ea', background: '#f0fdf4' }}>
              <div style={{ fontSize: '.85rem', color: '#065f46', fontWeight: 600, marginBottom: 8 }}>
                Pickup Route — {boardedEmployees.length} stop{boardedEmployees.length !== 1 ? 's' : ''}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {boardedEmployees.map((b, i) => (
                  <div key={b.employee.id} style={{ fontSize: '.8rem', color: '#065f46', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 700, minWidth: 20 }}>{i + 1}.</span>
                    <span style={{ fontWeight: 500 }}>{b.employee.fullName}</span>
                    <span style={{ opacity: .75 }}>— {b.employee.homeAddress || 'No address'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {boardedEmployees.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#6b7280', fontSize: '.85rem' }}>
              No employees checked in for this date.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.85rem' }}>
                <thead>
                  <tr style={{ background: '#f9fafb' }}>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>#</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Name</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Employee ID</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Phone</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Address</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Emp Doc ID</th>
                    <th style={{ padding: '10px 16px', textAlign: 'left', color: '#6b7280', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Scanned At</th>
                  </tr>
                </thead>
                <tbody>
                  {boardedEmployees.map((b, i) => (
                    <tr key={b.employee.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '10px 16px', color: '#9ca3af' }}>{i + 1}</td>
                      <td style={{ padding: '10px 16px', fontWeight: 500 }}>{b.employee.fullName}</td>
                      <td style={{ padding: '10px 16px' }}>{b.employee.employeeId || '—'}</td>
                      <td style={{ padding: '10px 16px' }}>{b.employee.phone}</td>
                      <td style={{ padding: '10px 16px', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {b.employee.homeAddress || '—'}
                      </td>
                      <td style={{ padding: '10px 16px', fontSize: '.75rem', color: '#9ca3af', fontFamily: 'monospace' }}>
                        {b.rawEmpId}
                      </td>
                      <td style={{ padding: '10px 16px', fontSize: '.85rem', color: '#6b7280' }}>
                        {b.scannedAt ? b.scannedAt.toLocaleTimeString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default DriverBoard