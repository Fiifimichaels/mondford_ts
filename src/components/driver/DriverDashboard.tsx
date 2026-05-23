import { useState, useEffect } from 'react'
import { useOutletContext, Link } from 'react-router-dom'
import type { DriverPortalContext } from '../../pages/driver/DriverPortal'
import { getSubscriptionsByOrg } from '../../services/firestore'
import type { SubscriptionData } from '../../services/firestore'

function DriverDashboard() {
  const { driver, org, route, bus, employees, today } = useOutletContext<DriverPortalContext>()
  const [subExpired, setSubExpired] = useState(false)
  const [subEndDate, setSubEndDate] = useState('')

  useEffect(() => {
    if (!driver?.orgId) return
    getSubscriptionsByOrg(driver.orgId).then(subs => {
      const active = subs.find(s => s.status === 'active' && s.paymentStatus === 'paid')
      if (!active) {
        const latest = subs.reduce((a, b) => !a || new Date(b.endDate) > new Date(a.endDate) ? b : a, null as (SubscriptionData & { id: string }) | null)
        if (latest && new Date(latest.endDate) < new Date()) {
          setSubExpired(true)
          setSubEndDate(latest.endDate)
        }
      }
    }).catch(() => {})
  }, [driver?.orgId])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {subExpired && (
        <div style={{
          background: 'linear-gradient(135deg, #fef2f2, #fee2e2)',
          border: '1px solid #fecaca', borderRadius: 14, padding: '16px 20px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" width="24" height="24" style={{ flexShrink: 0 }}>
              <circle cx="12" cy="12" r="10" /><path d="M12 8v4m0 4h.01" />
            </svg>
            <div>
              <div style={{ fontWeight: 700, color: '#991b1b', fontSize: '.95rem' }}>Organization Subscription Expired</div>
              <div style={{ color: '#b91c1c', fontSize: '.85rem', marginTop: 2 }}>
                {org?.name || 'Your organization'}'s subscription ended on {subEndDate}. Contact your organization admin to renew.
              </div>
            </div>
          </div>
          <Link to="/driver/portal/profile" style={{
            padding: '8px 16px', background: '#dc2626', color: '#fff', borderRadius: 8,
            textDecoration: 'none', fontSize: '.85rem', fontWeight: 600, whiteSpace: 'nowrap',
          }}>
            Contact Admin
          </Link>
        </div>
      )}
      {driver.orgId && org && (
        <div style={{
          background: 'linear-gradient(135deg, #008f37, #006b28)',
          borderRadius: 14, padding: '20px 24px', color: '#fff',
          display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap',
        }}>
          <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'rgba(255,255,255,.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.5" width="26" height="26">
              <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ margin: '0 0 2px', fontSize: '.8rem', opacity: .75, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em' }}>Currently Serving</p>
            <h3 style={{ margin: '0 0 4px', fontSize: '1.2rem', fontWeight: 700 }}>{org.name}</h3>
            <p style={{ margin: 0, fontSize: '.85rem', opacity: .85 }}>{employees.length} employee{employees.length !== 1 ? 's' : ''} assigned</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ margin: '0 0 2px', fontSize: '.75rem', opacity: .75 }}>Today's Date</p>
            <p style={{ margin: 0, fontWeight: 700, fontSize: '1rem' }}>{today}</p>
          </div>
        </div>
      )}

      {driver.routeId && route && (
        <div style={{
          background: 'linear-gradient(135deg, #1d4ed8, #1e40af)',
          borderRadius: 14, padding: '20px 24px', color: '#fff',
          display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap',
        }}>
          <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'rgba(255,255,255,.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.5" width="26" height="26">
              <path d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ margin: '0 0 2px', fontSize: '.8rem', opacity: .75, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.05em' }}>Assigned Route</p>
            <h3 style={{ margin: '0 0 4px', fontSize: '1.2rem', fontWeight: 700 }}>{route.from} → {route.to}</h3>
            <p style={{ margin: 0, fontSize: '.85rem', opacity: .85 }}>Departure: {route.departureTime} · Arrival: {route.arrivalTime}</p>
          </div>
        </div>
      )}

      <div style={{
        background: '#fff', borderRadius: 14, padding: 24,
        boxShadow: '0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="1.5" width="24" height="24">
              <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{driver.fullName}</h3>
            <p style={{ margin: '4px 0 0', color: '#6b7280', fontSize: '.85rem' }}>License: {driver.licenseNumber}</p>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: '.85rem' }}>
          <div><strong>Email:</strong> {driver.email || '—'}</div>
          <div><strong>Phone:</strong> {driver.phone}</div>
          {driver.orgId && (
            <>
              <div><strong>Organization:</strong> {org?.name || '—'}</div>
            </>
          )}
        </div>
      </div>

      {bus ? (
        <div style={{
          background: '#fff', borderRadius: 14, padding: 24,
          boxShadow: '0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04)',
        }}>
          <h3 style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="1.5" width="20" height="20">
              <path d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            Your Assigned Bus
          </h3>
          {bus.imageUrl && (
            <img src={bus.imageUrl} alt={bus.title} style={{ width: '100%', maxHeight: 200, objectFit: 'cover', borderRadius: 8, marginBottom: 12 }} />
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ padding: 12, background: '#f9fafb', borderRadius: 8 }}>
              <p style={{ fontSize: '.75rem', color: '#6b7280', margin: 0 }}>Model</p>
              <p style={{ fontSize: '1rem', fontWeight: 600, margin: '4px 0 0', color: '#111827' }}>{bus.title}</p>
            </div>
            <div style={{ padding: 12, background: '#f9fafb', borderRadius: 8 }}>
              <p style={{ fontSize: '.75rem', color: '#6b7280', margin: 0 }}>Capacity</p>
              <p style={{ fontSize: '1rem', fontWeight: 600, margin: '4px 0 0', color: '#111827' }}>{bus.capacity} seats</p>
            </div>
          </div>
        </div>
      ) : (
        <div style={{
          background: '#fff', borderRadius: 14, padding: 24, textAlign: 'center',
          boxShadow: '0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04)',
        }}>
          <p style={{ color: '#9ca3af' }}>No bus assigned yet. Contact Mondford Transport administration.</p>
        </div>
      )}

      {driver.orgId && (
        <div style={{
          background: 'linear-gradient(135deg, #eff6ff, #dbeafe)',
          border: '1px solid #bfdbfe', borderRadius: 14, padding: '20px 24px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="1.5" width="22" height="22">
              <path d="M3 7V5a2 2 0 012-2h2M3 17v2a2 2 0 002 2h2M17 3h2a2 2 0 012 2v2M17 21h2a2 2 0 002-2v-2" />
              <rect x="7" y="7" width="10" height="10" rx="1" />
            </svg>
            <h4 style={{ margin: 0, color: '#1e40af', fontSize: '.95rem' }}>QR Attendance Flow</h4>
          </div>
          <ol style={{ margin: 0, paddingLeft: 20, fontSize: '.85rem', color: '#1e40af', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <li>Go to the <strong>QR Code</strong> tab and tap <strong>Generate QR Code</strong></li>
            <li>A unique QR code will be displayed on your device for today</li>
            <li>Each employee opens their <strong>Employee Portal → QR Scan</strong> tab</li>
            <li>They tap <strong>Open Scanner</strong> and scan the QR code on your screen</li>
            <li>Their attendance is auto-marked as <strong>Present</strong> in the system</li>
            <li>A new QR code is generated automatically after each successful scan</li>
          </ol>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
        {driver?.orgId && (
          <div style={{
            background: '#fff', borderRadius: 12, padding: '20px 12px', textAlign: 'center',
            boxShadow: '0 1px 3px rgba(0,0,0,.06)',
          }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#008f37' }}>{employees.length}</div>
            <div style={{ fontSize: '.85rem', color: '#6b7280' }}>Assigned Employees</div>
          </div>
        )}
        {org && (
          <div style={{
            background: '#fff', borderRadius: 12, padding: '20px 12px', textAlign: 'center',
            boxShadow: '0 1px 3px rgba(0,0,0,.06)',
          }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#2563eb' }}>{org.name?.charAt(0) || 'O'}</div>
            <div style={{ fontSize: '.85rem', color: '#6b7280' }}>Organization</div>
          </div>
        )}
        {bus && (
          <div style={{
            background: '#fff', borderRadius: 12, padding: '20px 12px', textAlign: 'center',
            boxShadow: '0 1px 3px rgba(0,0,0,.06)',
          }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#d97706' }}>{bus.capacity}</div>
            <div style={{ fontSize: '.85rem', color: '#6b7280' }}>Bus Capacity</div>
          </div>
        )}
      </div>
    </div>
  )
}

export default DriverDashboard