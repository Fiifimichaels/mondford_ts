import { useState, useEffect } from 'react'
import { useOutletContext, Link } from 'react-router-dom'
import {
  getSubscriptionsByOrg, getEmployeesByOrg, getDepartmentsByOrg, getDriversByOrg,
  getLeavesByOrg, getOrgMessages, getHireServiceById,
  type OrganizationData, type SubscriptionData, type EmployeeData, type DepartmentData, type DriverData, type HireServiceData
} from '../../services/firestore'
import { getDaysLeft, getTrialDaysLeft } from '../../services/utils'

function OrgDashboard() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const [subs, setSubs] = useState<(SubscriptionData & { id: string })[]>([])
  const [employees, setEmployees] = useState<(EmployeeData & { id: string })[]>([])
  const [departments, setDepartments] = useState<(DepartmentData & { id: string })[]>([])
  const [drivers, setDrivers] = useState<(DriverData & { id: string })[]>([])
  const [assignedBus, setAssignedBus] = useState<HireServiceData & { id: string } | null>(null)
  const [pendingLeaves, setPendingLeaves] = useState(0)
  const [unreadMsgs, setUnreadMsgs] = useState(0)
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState<string[]>([])

  useEffect(() => {
    if (!org?.id) {
      setLoading(false)
      return
    }
    const load = async () => {
      setLoading(true)
      const errs: string[] = []
      try { setSubs(await getSubscriptionsByOrg(org.id)) } catch (e: any) { errs.push('Failed to load subscriptions'); setSubs([]) }
      try { setEmployees(await getEmployeesByOrg(org.id)) } catch { errs.push('Failed to load employees'); setEmployees([]) }
      try { setDepartments(await getDepartmentsByOrg(org.id)) } catch { errs.push('Failed to load departments'); setDepartments([]) }
      try {
        const driversData = await getDriversByOrg(org.id)
        setDrivers(driversData)
        const driverWithBus = driversData.find(d => d.assignedBus)
        if (driverWithBus?.assignedBus) {
          try { setAssignedBus(await getHireServiceById(driverWithBus.assignedBus)) } catch { setAssignedBus(null) }
        }
      } catch { errs.push('Failed to load drivers'); setDrivers([]) }
      try {
        const leaves = await getLeavesByOrg(org.id)
        setPendingLeaves(leaves.filter(x => x.status === 'Pending').length)
      } catch { setPendingLeaves(0) }
      try {
        const msgs = await getOrgMessages(org.id)
        setUnreadMsgs(msgs.filter(x => !x.read).length)
      } catch { setUnreadMsgs(0) }
      setErrors(errs)
      setLoading(false)
    }
    load()
  }, [org?.id])

  const activeSub = subs.find(s => s.status === 'active' && s.paymentStatus === 'paid')
  const pendingSub = subs.find(s => s.paymentStatus === 'unpaid')
  const isInTrial = getTrialDaysLeft(org?.createdAt) > 0

  if (loading) {
    return (
      <div className="admin-page">
        <div className="admin-page-header">
          <h1 className="admin-page-title">Loading dashboard...</h1>
        </div>
        <div className="overview-stats">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="stat-card" style={{ opacity: 0.5 }}>
              <div className="stat-header"><div className="stat-icon" style={{ background: '#e5e7eb' }} /></div>
              <div className="stat-value" style={{ background: '#e5e7eb', height: 24, width: 40, borderRadius: 4, margin: '8px auto' }} />
              <div className="stat-label" style={{ background: '#e5e7eb', height: 12, width: 80, borderRadius: 4, margin: '4px auto' }} />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1 className="admin-page-title">Welcome back, {org?.name}</h1>
        <p className="admin-page-desc">Here is an overview of your organization's transport operations.</p>
      </div>

      {errors.length > 0 && (
        <div style={{ padding: '12px 20px', borderRadius: 8, marginBottom: 20, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '.85rem' }}>
          <strong>Some data failed to load:</strong>
          <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}

      {pendingSub && !activeSub && (
        <div className="sub-alert sub-alert-warning">
          <span>
            <strong>Payment Pending.</strong> Your subscription payment has not been completed yet. Please complete payment to activate your subscription.
          </span>
          <Link to="/subscribe" className="modal-submit" style={{ textDecoration: 'none', fontSize: '.85rem', padding: '8px 16px' }}>
            Pay Now
          </Link>
        </div>
      )}

      {!activeSub && isInTrial && (
        <div className="sub-alert sub-alert-info">
          <span>
            <strong>Free Trial Active.</strong> Your organization is on a 3-day free trial.
          </span>
          <span style={{ fontWeight: 700, fontSize: '1.1rem', color: '#2563eb' }}>
            {getTrialDaysLeft(org?.createdAt)} day{getTrialDaysLeft(org?.createdAt) > 1 ? 's' : ''} remaining
          </span>
        </div>
      )}

      {!activeSub && !isInTrial && !pendingSub && (
        <div className="sub-alert sub-alert-danger">
          <div>
            <strong>Subscription Ended</strong>
            <p style={{ margin: '4px 0 0', fontSize: '.85rem', color: '#b91c1c' }}>
              Your organization's subscription and 3-day trial period have expired. Your employees can no longer book or mark attendance until you renew.
            </p>
          </div>
          <Link to="/org/admin/subscription" className="modal-submit" style={{ textDecoration: 'none', fontSize: '.85rem', padding: '8px 16px' }}>
            Renew Subscription
          </Link>
        </div>
      )}

      {activeSub && getDaysLeft(activeSub.endDate) <= 30 && (
        <div className="sub-alert sub-alert-orange">
          <span>
            <strong>Renewal Reminder.</strong> Your {activeSub.planName} plan expires in <strong>{getDaysLeft(activeSub.endDate)} days</strong>. Renew now to avoid service interruption.
          </span>
          <Link to="/org/admin/subscription" className="admin-btn admin-btn-primary" style={{ textDecoration: 'none', fontSize: '.85rem', padding: '8px 20px' }}>
            Renew Now
          </Link>
        </div>
      )}

      {activeSub && getDaysLeft(activeSub.endDate) > 30 && (
        <div className="sub-alert sub-alert-success" style={{ padding: '12px 20px', gap: 8 }}>
          <span>
            <strong>Subscription Active.</strong> Your {activeSub.planName} plan expires on {activeSub.endDate}.
          </span>
          <span style={{ fontWeight: 700, fontSize: '1.1rem', color: '#065f46' }}>
            {getDaysLeft(activeSub.endDate)} days remaining
          </span>
        </div>
      )}

      <div className="overview-stats">
        <div className="stat-card">
          <div className="stat-header">
            <div className="stat-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87m-4-12a4 4 0 010 7.75" />
              </svg>
            </div>
          </div>
          <div className="stat-value">{employees.length}</div>
          <div className="stat-label">Total Employees</div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <div className="stat-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
          </div>
          <div className="stat-value">{departments.length}</div>
          <div className="stat-label">Departments</div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <div className="stat-icon" style={{ background: '#fef2f2', color: '#dc2626' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                <circle cx="12" cy="12" r="10" /><path d="M16 12L12 8l-4 4M12 16V8" />
              </svg>
            </div>
          </div>
          <div className="stat-value">{drivers.length}</div>
          <div className="stat-label">Active Drivers</div>
        </div>

        <div className="stat-card">
          <div className="stat-header">
            <div className="stat-icon" style={{ background: '#faf5ff', color: '#7c3aed' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
          </div>
          <div className="stat-value" style={{ fontSize: '1.25rem' }}>
            {activeSub ? 'Active' : isInTrial ? `Trial (${getTrialDaysLeft(org?.createdAt)}d)` : pendingSub ? 'Pending Payment' : 'No Plan'}
          </div>
          <div className="stat-label">Subscription Status</div>
        </div>

        <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => window.location.href = '/org/admin/leave-approvals'}>
          <div className="stat-header">
            <div className="stat-icon" style={{ background: '#fef3c7', color: '#d97706' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
          </div>
          <div className="stat-value" style={{ color: pendingLeaves > 0 ? '#d97706' : '#16a34a' }}>{pendingLeaves}</div>
          <div className="stat-label">Pending Leave Requests</div>
        </div>

        <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => window.location.href = '/org/admin/messages'}>
          <div className="stat-header">
            <div className="stat-icon" style={{ background: '#dbeafe', color: '#2563eb' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                <path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
          </div>
          <div className="stat-value" style={{ color: unreadMsgs > 0 ? '#2563eb' : '#16a34a' }}>{unreadMsgs}</div>
          <div className="stat-label">Unread Messages</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginTop: '24px' }}>
        {activeSub && (
          <div className="admin-card">
            <div className="admin-card-header">
              <h3 className="admin-card-title">Active Subscription</h3>
              <span className="admin-status-badge" style={{ background: '#d1fae5', color: '#065f46', padding: '4px 10px', borderRadius: 20, fontSize: '.75rem', fontWeight: 600 }}>Active</span>
            </div>
            <div className="admin-card-body" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ color: '#64748b' }}>Plan Type</span>
                  <span style={{ fontWeight: '600', color: '#0f172a' }}>{activeSub.planName}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ color: '#64748b' }}>Assigned Bus</span>
                  <span style={{ fontWeight: '600', color: '#0f172a' }}>{activeSub.busName || assignedBus?.title || 'Not assigned'}</span>
                </div>
                {assignedBus && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #f1f5f9' }}>
                    <span style={{ color: '#64748b' }}>Bus Capacity</span>
                    <span style={{ fontWeight: '600', color: '#0f172a' }}>{assignedBus.capacity} seats</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ color: '#64748b' }}>Total Seats</span>
                  <span style={{ fontWeight: '600', color: '#0f172a' }}>{activeSub.seats}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: 8 }}>
                  <span style={{ color: '#64748b' }}>Expiry Date</span>
                  <span style={{ fontWeight: '600', color: '#dc2626' }}>{activeSub.endDate}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Days Left</span>
                  <span style={{ fontWeight: 700, fontSize: '1.1rem', color: getDaysLeft(activeSub.endDate) <= 7 ? '#dc2626' : getDaysLeft(activeSub.endDate) <= 30 ? '#d97706' : '#16a34a' }}>
                    {getDaysLeft(activeSub.endDate)}d
                  </span>
                </div>
              </div>

              {drivers.length > 0 && (
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: '2px solid #f1f5f9' }}>
                  <p style={{ fontSize: '.8rem', fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.05em', margin: '0 0 12px' }}>Assigned Driver</p>
                  {drivers.slice(0, 3).map(driver => (
                    <div key={driver.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', background: '#f8fafc', borderRadius: 8, marginBottom: 8 }}>
                      <div style={{ width: 38, height: 38, borderRadius: '50%', background: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#16a34a', fontSize: '.9rem', flexShrink: 0 }}>
                        {driver.fullName?.charAt(0).toUpperCase()}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: '.9rem', color: '#0f172a' }}>{driver.fullName}</div>
                        <div style={{ fontSize: '.8rem', color: '#6b7280', display: 'flex', gap: 12, marginTop: 2 }}>
                          <span>{driver.phone}</span>
                          {driver.licenseNumber && <span>{driver.licenseNumber}</span>}
                        </div>
                      </div>
                      <span style={{ fontSize: '.75rem', background: '#d1fae5', color: '#065f46', padding: '3px 8px', borderRadius: 12, fontWeight: 600 }}>Active</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="admin-card">
          <div className="admin-card-header">
            <h3 className="admin-card-title">Quick Actions</h3>
          </div>
          <div className="admin-card-body" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <a href="/org/admin/employees" className="admin-btn admin-btn-primary" style={{ textDecoration: 'none', textAlign: 'center' }}>Manage Employees</a>
            <a href="/org/admin/departments" className="admin-btn admin-btn-secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>Departments</a>
            <a href="/org/admin/drivers" className="admin-btn admin-btn-secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>Drivers ({drivers.length})</a>
            <a href="/org/admin/attendance" className="admin-btn admin-btn-secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>Attendance</a>
            <a href="/org/admin/leave-approvals" className="admin-btn admin-btn-secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>Leave Approvals {pendingLeaves > 0 && `(${pendingLeaves})`}</a>
            <a href="/org/admin/sms" className="admin-btn admin-btn-secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>Send SMS</a>
            <a href="/org/admin/messages" className="admin-btn admin-btn-secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>Messages {unreadMsgs > 0 && `(${unreadMsgs})`}</a>
            <a href="/org/admin/vehicle-reports" className="admin-btn admin-btn-secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>Vehicle Reports</a>
            <a href="/org/admin/subscription" className="admin-btn admin-btn-secondary" style={{ textDecoration: 'none', textAlign: 'center' }}>Subscription</a>
          </div>
        </div>
      </div>
    </div>
  )
}

export default OrgDashboard
