import { useState, useEffect, Fragment } from 'react'
import { getAllOrganizations, updateOrganization, getSubscriptionsByOrg, createSubscription, updateSubscription, deleteSubscription, createOrganization, generateUniqueOrgId, deleteOrganization, updateDriver, getAllSubscriptionPlans, getAllSubPlans, type OrganizationData, type SubscriptionData } from '../../services/firestore'
import { collection, getDocs } from 'firebase/firestore'
import { db } from '../../firebase'

function OrganizationsPage() {
  const [orgs, setOrgs] = useState<(OrganizationData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [stats, setStats] = useState({ total: 0, active: 0, employees: 0 })
  const [subMap, setSubMap] = useState<Record<string, SubscriptionData & { id: string }>>({})
  const [expiredMap, setExpiredMap] = useState<Record<string, SubscriptionData & { id: string }>>({})
  const [drivers, setDrivers] = useState<any[]>([])
  const [plans, setPlans] = useState<any[]>([])
  const [buses, setBuses] = useState<any[]>([])
  const [subPlans, setSubPlans] = useState<any[]>([])
  const [revenueStats, setRevenueStats] = useState<any>(null)
  const [expandedOrg, setExpandedOrg] = useState<string | null>(null)
  const [orgSubs, setOrgSubs] = useState<(SubscriptionData & { id: string })[]>([])
  const [loadingOrgSubs, setLoadingOrgSubs] = useState(false)

const [showExtend, setShowExtend] = useState<{ orgId: string; subId: string; endDate: string } | null>(null)
  const [extendDays, setExtendDays] = useState(30)
  const [extending, setExtending] = useState(false)

  const [showManualSub, setShowManualSub] = useState<string | null>(null)
  const [manualSub, setManualSub] = useState({ planName: '', durationMonths: 1, totalAmount: 0, seats: 20, startDate: new Date().toISOString().split('T')[0], busId: '', busName: '' })
  const [creatingManualSub, setCreatingManualSub] = useState(false)

  // Add organization modal states
  const [showAddOrg, setShowAddOrg] = useState(false)
  const [newOrg, setNewOrg] = useState({
    name: '',
    contactEmail: '',
    contactPhone: '',
    address: '',
    industry: '',
    employeeCount: 0,
    adminUid: '',
  })
  const [addingOrg, setAddingOrg] = useState(false)

  const handleAddOrganization = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newOrg.name.trim() || !newOrg.contactEmail.trim()) {
      setError('Organization name and email are required')
      return
    }
    setAddingOrg(true)
    setError('')
    try {
      const uniqueId = await generateUniqueOrgId()
      await createOrganization({
        name: newOrg.name,
        contactEmail: newOrg.contactEmail,
        contactPhone: newOrg.contactPhone,
        address: newOrg.address,
        industry: newOrg.industry,
        employeeCount: newOrg.employeeCount,
        adminUid: newOrg.adminUid || '',
        uniqueId,
        isActive: true,
      })
      setShowAddOrg(false)
      setNewOrg({ name: '', contactEmail: '', contactPhone: '', address: '', industry: '', employeeCount: 0, adminUid: '' })
      await fetchOrgs()
    } catch (err: any) {
      setError(err.message || 'Failed to create organization')
    } finally {
      setAddingOrg(false)
    }
  }

  const getDaysLeft = (endDate: string): number => {
    const end = new Date(endDate)
    const now = new Date()
    const diff = end.getTime() - now.getTime()
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
  }

  const getTrialDaysLeft = (createdAt: any): number => {
    const created = createdAt?.toDate ? createdAt.toDate() : new Date(createdAt)
    const end = new Date(created)
    end.setDate(end.getDate() + 3)
    const diff = end.getTime() - Date.now()
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
  }

  const isInTrial = (createdAt: any): boolean => {
    return getTrialDaysLeft(createdAt) > 0
  }

  const fetchOrgs = async () => {
    try {
      const results = await Promise.allSettled([
        getAllOrganizations(),
        getDocs(collection(db, 'drivers')),
        getAllSubscriptionPlans(),
        getAllSubPlans(),
        getDocs(collection(db, 'hire_services')),
        getDocs(collection(db, 'subscriptions')),
        getDocs(collection(db, 'employees')),
      ])
      const data = results[0].status === 'fulfilled' ? results[0].value : []
      const driversSnap = results[1].status === 'fulfilled' ? results[1].value : { docs: [] }
      const allPlans = results[2].status === 'fulfilled' ? results[2].value : []
      const allSubPlans = results[3].status === 'fulfilled' ? results[3].value : []
      const busesSnap = results[4].status === 'fulfilled' ? results[4].value : { docs: [] }
      const subsSnap = results[5].status === 'fulfilled' ? results[5].value : { docs: [] }
      const empSnap = results[6].status === 'fulfilled' ? results[6].value : { size: 0 }

      const rejected = results.filter(r => r.status === 'rejected')
      if (rejected.length > 0) {
        console.warn('Some Firestore queries failed:', rejected.map((r: any) => r.reason?.message))
      }

      const allDrivers = driversSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }))
      const allSubs = subsSnap.docs.map((d: any) => ({ id: d.id, ...d.data() } as SubscriptionData & { id: string }))
      setOrgs(data)
      const activeSubs = allSubs.filter(s => s.status === 'active' && s.paymentStatus === 'paid')
      const totalRevenue = allSubs.filter(s => s.paymentStatus === 'paid').reduce((sum: number, s: any) => sum + (Number(s.totalAmount) || 0), 0)
      setRevenueStats({
        totalSubscriptions: allSubs.length,
        activeSubscriptions: activeSubs.length,
        pendingSubscriptions: allSubs.filter(s => s.paymentStatus === 'unpaid').length,
        expiredSubscriptions: allSubs.filter(s => s.status === 'expired').length,
        totalRevenue,
        monthlyRevenue: Math.round(activeSubs.reduce((sum, s) => sum + ((s.totalAmount || 0) / (s.durationMonths || 1)), 0)),
        averageSubscriptionValue: activeSubs.length > 0 ? Math.round(totalRevenue / activeSubs.length) : 0,
      })
      setDrivers(allDrivers)
      setPlans(allPlans)
      setSubPlans(allSubPlans)
 
      const takenBusIds = new Set(
        allSubs.filter(s => s.status === 'active' || s.status === 'pending').map(s => s.busId).filter(Boolean)
      )
      const allBuses = busesSnap.docs.map(d => ({ id: d.id, ...d.data() }))
      setBuses(allBuses.map((b: any) => ({ ...b, isAvailable: !takenBusIds.has(b.id) })))

      const active = data.filter(o => o.isActive).length
      setStats({ total: data.length, active, employees: empSnap.size })
      const map: Record<string, SubscriptionData & { id: string }> = {}
      const expired: Record<string, SubscriptionData & { id: string }> = {}
      allSubs.forEach(s => {
        if (s.status === 'active' && s.paymentStatus === 'paid') {
          if (!map[s.orgId] || new Date(s.endDate) > new Date(map[s.orgId].endDate)) {
            map[s.orgId] = s
          }
        }
        // Track the latest sub per org (any status) for expiration display
        if (s.status === 'expired' || s.status === 'cancelled' || (s.endDate && new Date(s.endDate) < new Date())) {
          if (!expired[s.orgId] || new Date(s.endDate) > new Date(expired[s.orgId].endDate)) {
            expired[s.orgId] = s
          }
        }
      })
      // Remove expired entries where org has a valid active sub
      Object.keys(expired).forEach(orgId => {
        if (map[orgId]) delete expired[orgId]
      })
      setSubMap(map)
      setExpiredMap(expired)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchOrgs() }, [])

  const toggleStatus = async (orgId: string, currentStatus: boolean) => {
    setProcessingId(orgId)
    setError('')
    try {
      await updateOrganization(orgId, { isActive: !currentStatus })
      await fetchOrgs()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setProcessingId(null)
    }
  }

  const viewOrgSubs = async (orgId: string) => {
    if (expandedOrg === orgId) {
      setExpandedOrg(null)
      return
    }
    setExpandedOrg(orgId)
    setLoadingOrgSubs(true)
    try {
      const subs = await getSubscriptionsByOrg(orgId)
      setOrgSubs(subs)
    } catch {
      setOrgSubs([])
    } finally {
      setLoadingOrgSubs(false)
    }
  }

  const handleExtend = async () => {
    if (!showExtend) return
    setExtending(true)
    setError('')
    try {
      const newEnd = new Date(showExtend.endDate)
      newEnd.setDate(newEnd.getDate() + extendDays)
      await updateSubscription(showExtend.subId, { endDate: newEnd.toISOString().split('T')[0] })
      setShowExtend(null)
      setExtendDays(30)
      await fetchOrgs()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setExtending(false)
    }
  }

  const handleCreateManualSub = async () => {
    if (!showManualSub) return
    setCreatingManualSub(true)
    setError('')
    try {
      const endDate = new Date(manualSub.startDate)
      endDate.setMonth(endDate.getMonth() + manualSub.durationMonths)
      await createSubscription({
        orgId: showManualSub,
        planId: 'manual',
        planName: manualSub.planName || 'Manual Plan',
        busId: manualSub.busId || '',
        busName: manualSub.busName || '',
        seats: manualSub.seats,
        totalAmount: manualSub.totalAmount,
        durationMonths: manualSub.durationMonths,
        startDate: manualSub.startDate,
        endDate: endDate.toISOString().split('T')[0],
        status: 'active',
        paymentStatus: 'paid',
      })
      setShowManualSub(null)
      setManualSub({ planName: '', durationMonths: 1, totalAmount: 0, seats: 20, startDate: new Date().toISOString().split('T')[0], busId: '', busName: '' })
      await fetchOrgs()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setCreatingManualSub(false)
    }
  }

  const handleDeleteSubscription = async (subId: string) => {
    if (!confirm('Are you sure you want to delete this subscription record? This action cannot be undone.')) return
    setError('')
    try {
      await deleteSubscription(subId)
      if (expandedOrg) {
        const subs = await getSubscriptionsByOrg(expandedOrg)
        setOrgSubs(subs)
      }
      await fetchOrgs()
    } catch (err: any) {
      setError(err.message || 'Failed to delete subscription')
    }
  }

  const handleDeleteOrganization = async (orgId: string, orgName: string) => {
    if (!confirm(`Are you sure you want to delete the organization "${orgName}"? All its subscription records will remain in database but the organization profile will be removed. This action cannot be undone.`)) return
    setError('')
    try {
      await deleteOrganization(orgId)
      await fetchOrgs()
    } catch (err: any) {
      setError(err.message || 'Failed to delete organization')
    }
  }

  const handleAssignDriver = async (driverId: string, orgId: string) => {
    if (!driverId) return
    setError('')
    try {
      await updateDriver(driverId, { orgId })
      await fetchOrgs()
    } catch (err: any) {
      setError(err.message || 'Failed to assign driver')
    }
  }

  const handleUnassignDriver = async (driverId: string) => {
    if (!confirm('Are you sure you want to remove this driver from the organization?')) return
    setError('')
    try {
      await updateDriver(driverId, { orgId: '' })
      await fetchOrgs()
    } catch (err: any) {
      setError(err.message || 'Failed to unassign driver')
    }
  }

return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Organization Management</h1>
          <p className="admin-page-desc">Manage registered companies, subscriptions, and access.</p>
        </div>
        <button onClick={() => setShowAddOrg(true)} className="admin-btn admin-btn-primary">
          + Add Organization
        </button>
      </div>

      {revenueStats && (
        <div className="overview-stats-grid" style={{ marginBottom: '20px' }}>
          <div className="overview-stat-card">
            <div className="overview-stat-value" style={{ color: '#16a34a' }}>{revenueStats.activeSubscriptions}</div>
            <div className="overview-stat-label">Active Subscriptions</div>
          </div>
          <div className="overview-stat-card">
            <div className="overview-stat-value" style={{ color: '#2563eb' }}>GH₵ {revenueStats.monthlyRevenue.toLocaleString()}</div>
            <div className="overview-stat-label">Est. Monthly Revenue</div>
          </div>
          <div className="overview-stat-card">
            <div className="overview-stat-value" style={{ color: '#7c3aed' }}>GH₵ {revenueStats.totalRevenue.toLocaleString()}</div>
            <div className="overview-stat-label">Total Revenue</div>
          </div>
          <div className="overview-stat-card">
            <div className="overview-stat-value" style={{ color: '#d97706' }}>{revenueStats.pendingSubscriptions}</div>
            <div className="overview-stat-label">Pending Payments</div>
          </div>
        </div>
      )}

      <div className="overview-stats-grid" style={{ marginBottom: '24px' }}>
        <div className="overview-stat-card">
          <div className="overview-stat-value" style={{ color: '#008f37' }}>{stats.total}</div>
          <div className="overview-stat-label">Total Organizations</div>
        </div>
        <div className="overview-stat-card">
          <div className="overview-stat-value" style={{ color: '#2563eb' }}>{stats.active}</div>
          <div className="overview-stat-label">Active Partners</div>
        </div>
        <div className="overview-stat-card">
          <div className="overview-stat-value" style={{ color: '#d97706' }}>{stats.employees}</div>
          <div className="overview-stat-label">Total Employees</div>
        </div>
      </div>

      {error && (
        <div className="admin-error-message" style={{ color: 'red', marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      <div className="admin-card">
        <div className="admin-table-wrap">
          {loading ? (
            <div className="admin-loading" style={{ padding: '2rem' }}>Loading...</div>
          ) : orgs.length === 0 ? (
            <div className="admin-empty-state">No organizations registered yet.</div>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Organization</th>
                  <th>Contact</th>
                  <th>Subscription</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orgs.map(o => {
                  const sub = subMap[o.id]
                  const expiredSub = expiredMap[o.id]
                  const daysLeft = sub ? getDaysLeft(sub.endDate) : 0
                  return (
                    <Fragment key={o.id}>
                      <tr>
                        <td data-label="Organization">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#f0fdf4', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                              {o.name.charAt(0)}
                            </div>
                            <div>
                              <div style={{ fontWeight: '600' }}>{o.name}</div>
                              {o.uniqueId ? (
                                <div style={{ fontSize: '0.75rem', color: '#008f37', fontWeight: 600, fontFamily: 'monospace' }}>
                                  Code: {o.uniqueId}
                                </div>
                              ) : (
                                <div style={{ fontSize: '0.75rem', color: '#9ca3af' }}>No code yet (payment pending)</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td data-label="Contact">
                          <div style={{ fontSize: '0.9rem' }}>{o.contactEmail}</div>
                          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{o.contactPhone}</div>
                        </td>
                        <td data-label="Subscription">
                          {sub ? (
                            <div>
                              <div style={{ fontWeight: 500, fontSize: '0.85rem' }}>{sub.planName} — {sub.seats} seats</div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                                <span style={{
                                  fontSize: '0.8rem', fontWeight: 700,
                                  color: daysLeft <= 7 ? '#dc2626' : daysLeft <= 30 ? '#d97706' : '#16a34a',
                                }}>
                                  {daysLeft}d left
                                </span>
                                <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>ends {sub.endDate}</span>
                              </div>
                              <div style={{ marginTop: '4px', background: '#e2e8f0', borderRadius: '4px', height: '4px', maxWidth: '160px', overflow: 'hidden' }}>
                                <div style={{
                                  height: '100%',
                                  width: `${Math.min(100, Math.round((sub.totalAmount || 0) > 0 ? (1 - daysLeft / (sub.durationMonths * 30)) * 100 : 0))}%`,
                                  background: daysLeft <= 7 ? '#dc2626' : daysLeft <= 30 ? '#d97706' : '#16a34a',
                                  borderRadius: '4px',
                                }} />
                              </div>
                            </div>
                          ) : expiredSub ? (
                            <div>
                              <div style={{ fontWeight: 600, fontSize: '.85rem', color: '#dc2626', display: 'flex', alignItems: 'center', gap: 6 }}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                                  <circle cx="12" cy="12" r="10" /><path d="M12 8v4m0 4h.01" />
                                </svg>
                                Expired
                              </div>
                              <div style={{ fontSize: '.75rem', color: '#9ca3af', marginTop: 2 }}>
                                {expiredSub.planName} — ended {expiredSub.endDate}
                              </div>
                            </div>
                          ) : isInTrial(o.createdAt) ? (
                            <span style={{ fontWeight: 600, fontSize: '.85rem', color: '#2563eb' }}>
                              Trial ({getTrialDaysLeft(o.createdAt)}d left)
                            </span>
                          ) : (
                            <span style={{ color: '#9ca3af', fontSize: '.85rem' }}>No subscription</span>
                          )}
                        </td>
                        <td data-label="Status">
                          <span className="admin-status-badge" style={{
                            background: o.isActive ? '#d1fae5' : '#fee2e2',
                            color: o.isActive ? '#065f46' : '#991b1b'
                          }}>
                            {o.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td data-label="Actions">
                          <div className="admin-row-actions" style={{ flexDirection: 'column', gap: '4px' }}>
                            <button
                              onClick={() => toggleStatus(o.id, o.isActive)}
                              disabled={processingId === o.id}
                              className="admin-action-edit"
                              style={{ color: o.isActive ? '#ea580c' : '#16a34a', fontSize: '0.75rem' }}
                            >
                              {o.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              onClick={() => viewOrgSubs(o.id)}
                              className="admin-action-edit"
                              style={{ fontSize: '0.75rem' }}
                            >
                              {expandedOrg === o.id ? 'Hide History' : 'Sub History'}
                            </button>
                            {(sub || expiredSub) && (
                              <button
                                onClick={() => setShowExtend({ orgId: o.id, subId: (sub || expiredSub)!.id, endDate: (sub || expiredSub)!.endDate })}
                                className="admin-action-edit"
                                style={{ color: '#2563eb', fontSize: '0.75rem' }}
                              >
                                Extend
                              </button>
                            )}
                            <button
                              onClick={() => setShowManualSub(o.id)}
                              className="admin-action-edit"
                              style={{ color: '#7c3aed', fontSize: '0.75rem' }}
                            >
                              Manual Sub
                            </button>
                            <button
                              onClick={() => handleDeleteOrganization(o.id, o.name)}
                              className="admin-action-edit"
                              style={{ color: '#dc2626', fontSize: '0.75rem', fontWeight: 600 }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expandedOrg === o.id && (
                        <tr>
                          <td colSpan={5} style={{ background: '#f8fafc', padding: '24px 20px', borderTop: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
                              <h4 style={{ fontSize: '1rem', margin: 0, fontWeight: 800, color: '#0f172a' }}>
                                Manage Organization: {o.name}
                              </h4>
                              <button onClick={() => setExpandedOrg(null)} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '.85rem', fontWeight: 600 }}>✕ Close</button>
                            </div>
                            
                            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.8fr) minmax(0, 1.2fr)', gap: '24px' }}>
                              {/* Left Column: Subscriptions */}
                              <div>
                                <h5 style={{ fontSize: '0.85rem', margin: '0 0 12px 0', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                  Subscription History
                                </h5>
                                {loadingOrgSubs ? (
                                  <div style={{ padding: '20px 0', textAlign: 'center' }}><div className="spinner" /></div>
                                ) : orgSubs.length === 0 ? (
                                  <p style={{ color: '#9ca3af', fontSize: '0.85rem', margin: 0 }}>No subscription records found.</p>
                                ) : (
                                  <div className="admin-table-wrapper" style={{ margin: 0, boxShadow: 'none', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#fff', overflow: 'hidden' }}>
                                    <table className="admin-table" style={{ fontSize: '0.85rem', margin: 0 }}>
                                      <thead>
                                        <tr>
                                          <th>Plan</th>
                                          <th>Seats</th>
                                          <th>Amount</th>
                                          <th>Start</th>
                                          <th>End</th>
                                          <th>Status</th>
                                          <th>Payment</th>
                                          <th>Actions</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {orgSubs.map(s => (
                                          <tr key={s.id}>
                                            <td style={{ fontWeight: 500 }}>{s.planName}</td>
                                            <td>{s.seats}</td>
                                            <td>GH₵ {s.totalAmount?.toLocaleString()}</td>
                                            <td>{s.startDate}</td>
                                            <td>{s.endDate}</td>
                                            <td>
                                              <span className="admin-status-badge" style={{
                                                background: s.status === 'active' ? '#d1fae5' : s.status === 'expired' ? '#fee2e2' : '#fef3c7',
                                                color: s.status === 'active' ? '#065f46' : s.status === 'expired' ? '#991b1b' : '#92400e',
                                                fontSize: '0.7rem', padding: '2px 6px',
                                              }}>
                                                {s.status}
                                              </span>
                                            </td>
                                            <td>
                                              <span className="admin-status-badge" style={{
                                                background: s.paymentStatus === 'paid' ? '#d1fae5' : '#fef3c7',
                                                color: s.paymentStatus === 'paid' ? '#065f46' : '#92400e',
                                                fontSize: '0.7rem', padding: '2px 6px',
                                              }}>
                                                {s.paymentStatus}
                                              </span>
                                            </td>
                                            <td>
                                              <button
                                                onClick={() => handleDeleteSubscription(s.id)}
                                                className="admin-action-delete"
                                                style={{ color: '#dc2626', fontWeight: 600, border: 'none', background: 'none', cursor: 'pointer', fontSize: '.8rem' }}
                                              >
                                                Delete
                                              </button>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                              
                              {/* Right Column: Drivers */}
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                  <h5 style={{ fontSize: '0.85rem', margin: 0, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    Assigned Drivers
                                  </h5>
                                </div>
                                
                                {/* Assign Driver Form */}
                                <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px', marginBottom: '16px' }}>
                                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>
                                    Assign a New Driver
                                  </label>
                                  <div style={{ display: 'flex', gap: '8px' }}>
                                    <select 
                                      onChange={(e) => {
                                        handleAssignDriver(e.target.value, o.id)
                                        e.target.value = "" // Reset selection
                                      }}
                                      defaultValue=""
                                      style={{ flex: 1, padding: '8px 12px', fontSize: '0.8rem', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#fff' }}
                                    >
                                      <option value="" disabled>— Select available driver —</option>
                                      {drivers
                                        .filter(d => d.orgId !== o.id)
                                        .map(d => (
                                          <option key={d.id} value={d.id}>
                                            {d.fullName} ({d.email}) {d.orgId ? `[Currently: ${orgs.find(org => org.id === d.orgId)?.name || 'Other Org'}]` : '[Unassigned]'}
                                          </option>
                                        ))}
                                    </select>
                                  </div>
                                </div>
                                
                                {/* Assigned Drivers List */}
                                <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', background: '#fff', overflow: 'hidden' }}>
                                  {drivers.filter(d => d.orgId === o.id).length === 0 ? (
                                    <p style={{ color: '#9ca3af', fontSize: '0.8rem', margin: 0, padding: '16px', textAlign: 'center' }}>
                                      No drivers assigned to this organization.
                                    </p>
                                  ) : (
                                    <div style={{ display: 'grid' }}>
                                      {drivers.filter(d => d.orgId === o.id).map(d => (
                                        <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid #f1f5f9' }}>
                                          <div>
                                            <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#0f172a' }}>{d.fullName}</div>
                                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{d.email} | {d.phone || 'No Phone'}</div>
                                          </div>
                                          <button
                                            onClick={() => handleUnassignDriver(d.id)}
                                            style={{ color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600, padding: '4px 8px', borderRadius: '4px' }}
                                          >
                                            Remove
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Extend Modal */}
      {showExtend && (
        <div className="admin-modal-overlay">
          <div className="admin-modal" style={{ maxWidth: '400px' }}>
            <div className="admin-modal-header">
              <h3>Extend Subscription</h3>
              <button className="admin-modal-close" onClick={() => setShowExtend(null)}>&times;</button>
            </div>
            <div className="admin-modal-body">
              <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '16px' }}>
                Current end date: <strong>{showExtend.endDate}</strong>
              </p>
              <div className="admin-form-group">
                <label>Extend by (days)</label>
                <input type="number" className="admin-input" value={extendDays} onChange={e => setExtendDays(Number(e.target.value))} min={1} />
              </div>
            </div>
            <div className="admin-modal-footer">
              <button className="admin-btn admin-btn-secondary" onClick={() => setShowExtend(null)}>Cancel</button>
              <button className="admin-btn admin-btn-primary" onClick={handleExtend} disabled={extending}>
                {extending ? 'Extending...' : `Extend by ${extendDays} days`}
              </button>
            </div>
          </div>
        </div>
      )}

{/* Manual Subscription Modal */}
      {showManualSub && (
        <div className="admin-modal-overlay">
          <div className="admin-modal" style={{ maxWidth: '500px' }}>
            <div className="admin-modal-header">
              <h3>Create Manual Subscription</h3>
              <button className="admin-modal-close" onClick={() => setShowManualSub(null)}>&times;</button>
            </div>
            <div className="admin-modal-body">
              <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '16px' }}>
                Create an offline/manual subscription for <strong>{orgs.find(o => o.id === showManualSub)?.name}</strong>
              </p>
              <div className="admin-form-group">
                <label>Select Subscription Plan</label>
                <select 
                  className="admin-input" 
                  value={plans.find(p => p.name === manualSub.planName)?.id || ""}
                  onChange={e => {
                    const selectedId = e.target.value
                    const selected = plans.find(p => p.id === selectedId)
                    if (selected) {
                      const linkedSubPlans = subPlans.filter((sp: any) => sp.subscriptionPlanId === selectedId)
                      const suggestedPrice = linkedSubPlans.length > 0
                        ? Math.min(...linkedSubPlans.map((sp: any) => sp.price)) * (selected.durationMonths || 1)
                        : 0
                      setManualSub(p => ({ 
                        ...p, 
                        planName: selected.name,
                        durationMonths: selected.durationMonths || 1,
                        totalAmount: suggestedPrice,
                      }))
                    }
                  }}
                  style={{ background: '#fff' }}
                >
                  <option value="" disabled>— Select active plan —</option>
                  {plans.filter(p => p.isActive).map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.durationMonths} Month{p.durationMonths > 1 ? 's' : ''})
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-form-group">
                <label>Select Assigned Bus (Optional)</label>
                <select 
                  className="admin-input" 
                  value={manualSub.busId}
                  onChange={e => {
                    const selectedId = e.target.value
                    const selected = buses.find(b => b.id === selectedId)
                    setManualSub(p => ({ 
                      ...p, 
                      busId: selectedId,
                      busName: selected ? selected.title : '',
                      seats: selected ? selected.capacity : p.seats,
                    }))
                  }}
                  style={{ background: '#fff' }}
                >
                  <option value="">— Skip / No Bus assigned —</option>
                  {buses.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.capacity} seats) {b.isAvailable ? '[Available]' : '[Assigned to another org]'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-form-group">
                <label>Total Amount (GH₵)</label>
                <input type="number" className="admin-input" min={0} value={manualSub.totalAmount} onChange={e => setManualSub(p => ({ ...p, totalAmount: Number(e.target.value) }))} />
              </div>
              <div className="admin-form-group">
                <label>Seats</label>
                <input type="number" className="admin-input" min={1} value={manualSub.seats} onChange={e => setManualSub(p => ({ ...p, seats: Number(e.target.value) }))} />
              </div>
              <div className="admin-form-group">
                <label>Start Date</label>
                <input type="date" className="admin-input" value={manualSub.startDate} onChange={e => setManualSub(p => ({ ...p, startDate: e.target.value }))} />
              </div>
            </div>
            <div className="admin-modal-footer">
              <button className="admin-btn admin-btn-secondary" onClick={() => setShowManualSub(null)}>Cancel</button>
              <button className="admin-btn admin-btn-primary" onClick={handleCreateManualSub} disabled={creatingManualSub}>
                {creatingManualSub ? 'Creating...' : 'Create Manual Subscription'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Organization Modal */}
      {showAddOrg && (
        <div className="admin-modal-overlay">
          <div className="admin-modal" style={{ maxWidth: '500px' }}>
            <div className="admin-modal-header">
              <h3>Add New Organization</h3>
              <button className="admin-modal-close" onClick={() => setShowAddOrg(false)}>&times;</button>
            </div>
            <form onSubmit={handleAddOrganization}>
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label>Organization Name *</label>
                  <input className="admin-input" value={newOrg.name} onChange={e => setNewOrg(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Khompatek IT Solutions" required />
                </div>
                <div className="admin-form-group">
                  <label>Contact Email *</label>
                  <input className="admin-input" type="email" value={newOrg.contactEmail} onChange={e => setNewOrg(p => ({ ...p, contactEmail: e.target.value }))} placeholder="contact@company.com" required />
                </div>
                <div className="admin-form-group">
                  <label>Contact Phone</label>
                  <input className="admin-input" type="tel" value={newOrg.contactPhone} onChange={e => setNewOrg(p => ({ ...p, contactPhone: e.target.value }))} placeholder="+233 XX XXX XXXX" />
                </div>
                <div className="admin-form-group">
                  <label>Address</label>
                  <input className="admin-input" value={newOrg.address} onChange={e => setNewOrg(p => ({ ...p, address: e.target.value }))} placeholder="Organization address" />
                </div>
                <div className="admin-form-group">
                  <label>Industry</label>
                  <input className="admin-input" value={newOrg.industry} onChange={e => setNewOrg(p => ({ ...p, industry: e.target.value }))} placeholder="e.g. Technology, Healthcare, etc." />
                </div>
                <div className="admin-form-group">
                  <label>Expected Employee Count</label>
                  <input className="admin-input" type="number" min={1} value={newOrg.employeeCount} onChange={e => setNewOrg(p => ({ ...p, employeeCount: Number(e.target.value) }))} />
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setShowAddOrg(false)}>Cancel</button>
                <button type="submit" className="admin-btn admin-btn-primary" disabled={addingOrg}>
                  {addingOrg ? 'Creating...' : 'Create Organization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default OrganizationsPage
