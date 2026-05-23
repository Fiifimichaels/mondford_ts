import { useEffect, useState, useRef, useCallback } from 'react'
import { onAuthStateChanged, signOut, updatePassword } from 'firebase/auth'
import { auth } from '../../firebase'
import { useNavigate, useLocation, Outlet, Link } from 'react-router-dom'
import { getUserRole, getOrganizationByAdmin, getAllSubscriptionPlans, getAllSubPlans, getSubscriptionsByOrg, checkForcePasswordChange, clearForcePasswordChange, logActivity, getAdminConversationsByOrg, getEmployeeConversationsByParticipant, type UserRole, type OrganizationData, type SubscriptionPlanData, type SubPlanData, type SubscriptionData } from '../../services/firestore'
import DriverPortal from '../driver/DriverPortal'
import { useIdleTimeout } from '../../hooks/useIdleTimeout'
import logoImg from '../../assets/logo.png'

const orgNavGroups = [
  {
    title: 'Main',
    items: [
      { path: '/org/admin/dashboard', label: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
      { path: '/org/admin/subscription', label: 'Subscription', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
    ]
  },
  {
    title: 'Fleet & Staff',
    items: [
      { path: '/org/admin/employees', label: 'Employees', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z' },
      { path: '/org/admin/departments', label: 'Departments', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
      { path: '/org/admin/drivers', label: 'Drivers', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z' },
      { path: '/org/admin/attendance', label: 'Attendance', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
      { path: '/org/admin/leave-approvals', label: 'Leave Approvals', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
      { path: '/org/admin/sms', label: 'SMS', icon: 'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z' },
    ]
  },
  {
    title: 'Monitoring',
    items: [
      { path: '/org/admin/support-chat', label: 'Support Chat', icon: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z' },
      { path: '/org/admin/vehicle-reports', label: 'Vehicle Reports', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
      { path: '/org/admin/employee-chat', label: 'Employee Chat', icon: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z' },
    ]
  }
]

function OrgLayout() {
  const [user, setUser] = useState<any>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [authDone, setAuthDone] = useState(false)
  const [org, setOrg] = useState<(OrganizationData & { id: string }) | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [plans, setPlans] = useState<(SubscriptionPlanData & { id: string })[]>([])
  const [subPlans, setSubPlans] = useState<(SubPlanData & { id: string })[]>([])
  const [activeSub, setActiveSub] = useState<SubscriptionData | null>(null)
  const [countdown, setCountdown] = useState<string>('')
  const [forcePasswordChange, setForcePasswordChange] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [updatingPassword, setUpdatingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const [unreadCounts, setUnreadCounts] = useState({ supportChat: 0, employeeChat: 0 })

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)')
    if (mq.matches) setSidebarOpen(false)
    const handler = (e: MediaQueryListEvent) => setSidebarOpen(!e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  const handleLogout = () => {
    const email = auth.currentUser?.email || 'unknown'
    logActivity({ userName: email.split('@')[0], userEmail: email, action: 'Logout', details: 'Org portal logout' }).catch(() => {})
    signOut(auth); navigate('/')
  }
  const closeSidebarMobile = () => { if (window.innerWidth < 900) setSidebarOpen(false) }
  useIdleTimeout(handleLogout, 3600000)

  const today = new Date().toISOString().split('T')[0]

  const isPlanInEffect = (planId?: string) => {
    if (!planId) return false
    const plan = plans.find(p => p.id === planId)
    if (!plan) return false
    if (plan.effectFrom && today < plan.effectFrom) return false
    if (plan.effectTo && today > plan.effectTo) return false
    return true
  }

  useEffect(() => {
    getAllSubscriptionPlans().then(setPlans).catch(() => {})
    getAllSubPlans().then(setSubPlans).catch(() => {})
  }, [])

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async u => {
      setUser(u)
      if (!u) {
        setAuthDone(true)
        return
      }
      try {
        const r = await getUserRole(u.uid)
        setRole(r)
        if (r === 'admin') {
          const [o, needsChange] = await Promise.all([
            getOrganizationByAdmin(u.uid),
            checkForcePasswordChange(u.uid)
          ])
          setOrg(o)
          setForcePasswordChange(needsChange)
        }
      } catch {} finally {
        setAuthDone(true)
      }
    })
    const timeout = setTimeout(() => setAuthDone(true), 15000)
    return () => { unsub(); clearTimeout(timeout) }
  }, [navigate])

  useEffect(() => {
    if (org?.id) {
      getSubscriptionsByOrg(org.id).then(subs => {
        const active = subs.find(s => s.status === 'active' && s.paymentStatus === 'paid')
        setActiveSub(active || null)
      }).catch(() => {})
    }
  }, [org?.id])

  useEffect(() => {
    if (!activeSub?.endDate) {
      setCountdown('')
      return
    }

    const calculateCountdown = () => {
      const end = new Date(activeSub.endDate).getTime()
      const now = new Date().getTime()
      const diff = end - now

      if (diff <= 0) {
        setCountdown('0d 0h 0m 0s')
        return
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24))
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
      const seconds = Math.floor((diff % (1000 * 60)) / 1000)

      setCountdown(`${days}d ${hours}h ${minutes}m ${seconds}s`)
    }

    calculateCountdown()
    const interval = setInterval(calculateCountdown, 1000)

    return () => clearInterval(interval)
  }, [activeSub?.endDate])

  const fetchUnreadCounts = useCallback(async () => {
    if (!org?.id) return
    const uid = auth.currentUser?.uid
    if (!uid) return
    try {
      const [adminConvs, empConvs] = await Promise.all([
        getAdminConversationsByOrg(org.id),
        getEmployeeConversationsByParticipant(uid),
      ])
      const supportUnread = adminConvs.reduce((sum, c) => sum + (c.unreadOrg || 0), 0)
      const empUnread = empConvs.reduce((sum, c) => sum + ((c.unreadCounts?.[uid] || 0)), 0)
      setUnreadCounts({ supportChat: supportUnread, employeeChat: empUnread })
    } catch {}
  }, [org?.id])

  useEffect(() => {
    if (org?.id) fetchUnreadCounts()
    const interval = setInterval(fetchUnreadCounts, 5000)
    return () => clearInterval(interval)
  }, [org?.id, fetchUnreadCounts])

  const getTrialDaysLeft = (): number => {
    if (!org?.createdAt) return 0
    const created = org.createdAt.toDate ? org.createdAt.toDate() : new Date(org.createdAt as any)
    const end = new Date(created)
    end.setDate(end.getDate() + 3)
    const diff = end.getTime() - Date.now()
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
  }
  const isInTrial = getTrialDaysLeft() > 0
  // Allow trial access even without uniqueId
  const needsPayment = org && !org.uniqueId && !isInTrial
  const isSubscriptionExpired = org?.uniqueId && !activeSub && !isInTrial

  const isActive = (path: string) => {
    if (path === '/org/admin/dashboard') return location.pathname === '/org/admin/dashboard'
    return location.pathname.startsWith(path)
  }

  if (!authDone) {
    return (
      <div className="admin-loading">
        <div className="spinner" />
        <p>Loading...</p>
      </div>
    )
  }

  if (!user && location.pathname === '/org') {
    return (
      <div className="page-wrapper">
        <section className="page-hero" style={{
          background: 'linear-gradient(135deg, rgba(0,143,55,.55), rgba(0,120,46,.65), rgba(0,107,40,.7))',
          backgroundSize: 'cover', backgroundPosition: 'center',
        }}>
          <div className="page-hero-overlay" />
          <div className="page-hero-content">
            <h1>Organization Portal</h1>
            <p>Transport solutions for your workforce</p>
          </div>
        </section>

        <section className="subscribe-section">
          <div className="subscribe-container">
            <div style={{ textAlign: 'center', marginBottom: 40 }}>
              <h2>Choose a Plan for Your Organization</h2>
              <p style={{ color: '#6b7280', maxWidth: 500, margin: '8px auto' }}>
                Select a subscription plan and get a dedicated bus for your employees.
              </p>
            </div>

            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 40 }}>
              {subPlans.filter(sp => sp.isActive && isPlanInEffect(sp.subscriptionPlanId)).slice(0, 3).map(sp => {
                const linkedPlan = plans.find(p => p.id === sp.subscriptionPlanId)
                return (
                  <div key={sp.id} className="plan-card" style={{ flex: '1 1 280px', maxWidth: 320, display: 'flex', flexDirection: 'column' }}>
                    <h3>{sp.name}</h3>
                    <div className="plan-price">
                      <span style={{ fontSize: '1.5rem', fontWeight: 700, color: '#16a34a' }}>GH₵ {sp.price.toLocaleString()}</span>
                    </div>
                    <p style={{ fontSize: '.85rem', color: '#6b7280', margin: '8px 0' }}>{sp.description}</p>
                    {linkedPlan && <>
                      <p style={{ fontSize: '.8rem', color: '#92400e', background: '#fef3c7', padding: '4px 10px', borderRadius: 6, marginBottom: 4 }}>
                        {linkedPlan.name} — {linkedPlan.discountPercent > 0 ? `${linkedPlan.discountPercent}% discount` : 'No discount'}
                      </p>
                      {linkedPlan.effectFrom && linkedPlan.effectTo && (
                        <p style={{ fontSize: '.75rem', color: '#6b7280', margin: '0 0 8px' }}>
                          Valid: {linkedPlan.effectFrom} to {linkedPlan.effectTo}
                        </p>
                      )}
                    </>}
                    <p style={{ fontSize: '.85rem', color: '#374151', fontWeight: 500 }}>Up to {sp.seatCapacity} seats</p>
                    <ul className="plan-features" style={{ flex: 1 }}>
                      {sp.features.map((f, i) => <li key={i}>{f}</li>)}
                    </ul>
                    <Link to="/subscribe" className="subscribe-cta" style={{ textDecoration: 'none', textAlign: 'center', display: 'block' }}>
                      Get Started
                    </Link>
                  </div>
                )
              })}
            </div>

            <div style={{ textAlign: 'center', borderTop: '1px solid #e5e7eb', paddingTop: 24 }}>
              <p style={{ color: '#6b7280', fontSize: '.9rem', marginBottom: 12 }}>
                Already have an account? Sign in with your organization code.
              </p>
              <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
                <Link to="/org/login" className="modal-submit" style={{ textDecoration: 'none', fontSize: '.85rem', padding: '10px 24px' }}>
                  Sign In
                </Link>
                <Link to="/subscribe" className="admin-btn admin-btn-secondary" style={{ textDecoration: 'none', padding: '10px 24px', borderRadius: 8, border: '1px solid #008f37', color: '#008f37', fontSize: '.85rem' }}>
                  Register Your Organization
                </Link>
              </div>
              <Link to="/" style={{ display: 'inline-block', marginTop: 16, fontSize: '.8rem', color: '#9ca3af' }}>
                ← Back to Home
              </Link>
            </div>
          </div>
        </section>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="page-wrapper">
        <div className="subscribe-success" style={{ padding: '80px 24px', textAlign: 'center' }}>
          <h2>Sign In Required</h2>
          <p>Please sign in to access the organization portal.</p>
          <Link to="/org/login" className="modal-submit" style={{ display: 'inline-block', marginTop: '1rem', textDecoration: 'none' }}>Sign In</Link>
        </div>
      </div>
    )
  }

  if (location.pathname.startsWith('/org/employee')) {
    return <Outlet context={{ org, role }} />
  }

  if (needsPayment) {
    return (
      <div className="page-wrapper">
        <section className="page-hero" style={{
          background: 'linear-gradient(135deg, rgba(0,143,55,.55), rgba(0,120,46,.65), rgba(0,107,40,.7))',
          backgroundSize: 'cover', backgroundPosition: 'center',
        }}>
          <div className="page-hero-overlay" />
          <div className="page-hero-content">
            <h1>Payment Required</h1>
            <p>Complete your subscription payment to activate your organization portal</p>
          </div>
        </section>
        <section className="subscribe-section">
          <div className="subscribe-container" style={{ maxWidth: 500, textAlign: 'center', padding: '40px 24px' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="64" height="64" style={{ color: '#d97706', marginBottom: 16 }}>
              <circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" />
            </svg>
            <h2>Subscription Payment Pending</h2>
            <p style={{ color: '#6b7280', margin: '12px 0 24px' }}>
              Your organization registration is incomplete. Please complete payment to receive your organization code and activate your subscription. Once payment is confirmed, your organization code and login credentials will be sent to your registered email and phone.
            </p>
            <Link to="/subscribe" className="modal-submit" style={{ display: 'inline-block', textDecoration: 'none' }}>
              Complete Payment
            </Link>
            <div style={{ marginTop: 16 }}>
              <button onClick={() => { signOut(auth); navigate('/') }}
                className="admin-btn admin-btn-secondary" style={{ padding: '10px 20px', borderRadius: 8 }}>
                Sign Out
              </button>
            </div>
          </div>
        </section>
      </div>
    )
  }
  // Allow access to all org admin pages even when expired (read-only viewing)
  if (isSubscriptionExpired && !location.pathname.startsWith('/org/admin/')) {
    return (
      <div className="page-wrapper">
        <section className="page-hero" style={{
          background: 'linear-gradient(135deg, rgba(220,38,38,.55), rgba(185,28,28,.65), rgba(153,27,27,.7))',
          backgroundSize: 'cover', backgroundPosition: 'center',
        }}>
          <div className="page-hero-overlay" />
          <div className="page-hero-content">
            <h1>Subscription Expired</h1>
            <p>Your subscription has ended. Renew to continue accessing your dashboard.</p>
          </div>
        </section>
        <section className="subscribe-section">
          <div className="subscribe-container" style={{ maxWidth: 500, textAlign: 'center', padding: '40px 24px' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="64" height="64" style={{ color: '#dc2626', marginBottom: 16 }}>
              <path d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h2>Subscription Ended</h2>
            <p style={{ color: '#6b7280', margin: '12px 0 24px' }}>
              Your organization's subscription and 3-day trial period have expired. Your employees can no longer book or mark attendance until you renew.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/org/admin/subscription" className="modal-submit" style={{ display: 'inline-block', textDecoration: 'none', background: '#dc2626' }}>
                Renew Subscription
              </Link>
              <Link to="/org/admin/dashboard" className="admin-btn admin-btn-secondary" style={{ display: 'inline-block', textDecoration: 'none', padding: '10px 20px', borderRadius: 8, background: '#fff', color: '#374151' }}>
                Dashboard Overview
              </Link>
            </div>
            <div style={{ marginTop: 16 }}>
              <button onClick={() => { signOut(auth); navigate('/') }}
                className="admin-btn admin-btn-secondary" style={{ padding: '10px 20px', borderRadius: 8 }}>
                Sign Out
              </button>
            </div>
          </div>
        </section>
      </div>
    )
  }

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match')
      return
    }
    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters')
      return
    }
    setUpdatingPassword(true)
    setPasswordError('')
    try {
      await updatePassword(user, newPassword)
      await clearForcePasswordChange(user.uid)
      setForcePasswordChange(false)
    } catch (err: any) {
      setPasswordError(err.message || 'Failed to update password')
    } finally {
      setUpdatingPassword(false)
    }
  }

  if (forcePasswordChange) {
    return (
      <div className="page-wrapper" style={{ background: '#f8fafc', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div className="admin-card" style={{ maxWidth: 400, width: '100%', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)' }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ width: 64, height: 64, background: '#fef3c7', color: '#d97706', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="32" height="32"><path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
            </div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Security Update</h2>
            <p style={{ color: '#64748b', fontSize: '.875rem', marginTop: 8 }}>You are required to change your password before continuing.</p>
          </div>
          {passwordError && <div className="admin-error-message" style={{ marginBottom: 16 }}>{passwordError}</div>}
          <form onSubmit={handleUpdatePassword}>
            <div className="admin-form-group">
              <label>New Password</label>
              <input type="password" required className="admin-input" value={newPassword} onChange={e => setNewPassword(e.target.value)} />
            </div>
            <div className="admin-form-group">
              <label>Confirm New Password</label>
              <input type="password" required className="admin-input" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
            </div>
            <button type="submit" className="admin-btn admin-btn-primary" style={{ width: '100%', padding: '12px' }} disabled={updatingPassword}>
              {updatingPassword ? 'Updating...' : 'Change Password & Continue'}
            </button>
            <button type="button" onClick={() => signOut(auth)} className="admin-btn admin-btn-secondary" style={{ width: '100%', marginTop: 12, padding: '10px' }}>
              Sign Out
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (role === 'driver') {
    return <DriverPortal user={user} />
  }

  if (role === 'admin' && !org) {
    return (
      <div className="page-wrapper">
        <div className="subscribe-success" style={{ padding: '80px 24px', textAlign: 'center', maxWidth: 600, margin: '40px auto', borderRadius: 12, boxShadow: '0 4px 20px rgba(0,0,0,0.08)', background: '#fff' }}>
          <div style={{ width: 64, height: 64, background: '#fee2e2', color: '#dc2626', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="32" height="32">
              <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01" />
            </svg>
          </div>
          <h2>No Organization Associated</h2>
          <p style={{ color: '#64748b', marginTop: 8, fontSize: '0.95rem', lineHeight: 1.6 }}>
            Your account has administrator privileges, but we couldn't find an active organization registered under this account. Please subscribe to register your organization or contact support.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 24 }}>
            <Link to="/subscribe" className="modal-submit" style={{ textDecoration: 'none', padding: '10px 24px', display: 'inline-block' }}>Subscribe Now</Link>
            <button onClick={() => { signOut(auth); navigate('/') }} className="admin-btn admin-btn-secondary" style={{ padding: '10px 20px', borderRadius: 8, border: '1px solid #cbd5e1', cursor: 'pointer', background: '#fff' }}>
              Sign Out
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (role !== 'admin') {
    return (
      <div className="page-wrapper">
        <div className="subscribe-success" style={{ padding: '80px 24px', textAlign: 'center' }}>
          <h2>Access Denied</h2>
          <p>You need an Organization Admin account to access this area.</p>
          <Link to="/subscribe" className="modal-submit" style={{ display: 'inline-block', marginTop: '1rem', textDecoration: 'none' }}>Subscribe Now</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-shell org-layout">
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-sidebar-brand">
            <img src={logoImg} alt="Mondford Transport" className="admin-sidebar-logo" />
            <div>
              <span className="admin-brand-name">{org?.name || 'Organization'}</span>
              <span className="admin-brand-sub">Code: {org?.uniqueId || '—'}</span>
            </div>
          </div>
        </div>
        <nav className="admin-sidebar-nav">
          {orgNavGroups.map(group => (
            <div key={group.title} className="admin-sidebar-group">
              <div className="admin-sidebar-label">{group.title}</div>
               {group.items.map(item => {
                  const badgeCount = group.title === 'Monitoring'
                    ? item.label === 'Support Chat' ? unreadCounts.supportChat
                    : item.label === 'Employee Chat' ? unreadCounts.employeeChat
                    : 0
                    : 0
                  return (
                  <Link key={item.path} to={item.path}
                    className={`admin-nav-item ${isActive(item.path) ? 'active' : ''}`}
                    onClick={closeSidebarMobile}
                    style={{ position: 'relative' }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="admin-nav-icon">
                      <path d={item.icon} />
                    </svg>
                    <span>{item.label}</span>
                    {badgeCount > 0 && (
                      <span style={{
                        position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                        background: '#ef4444', color: '#fff', fontSize: '.65rem', fontWeight: 700,
                        minWidth: 18, height: 18, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        padding: '0 4px', boxShadow: '0 2px 4px rgba(239,68,68,.3)',
                      }}>{badgeCount > 99 ? '99+' : badgeCount}</span>
                    )}
                  </Link>
                )})}
            </div>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <Link to="/" className="admin-sidebar-action-link">← Back to Site</Link>
          <button onClick={() => { signOut(auth); navigate('/') }} className="admin-sidebar-action-link logout-item" style={{ background: 'none', border: 'none', cursor: 'pointer', marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            Logout
          </button>
        </div>
      </aside>

      {sidebarOpen && <div className="admin-sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      <div className="admin-main-area">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button className={`admin-toggle-btn ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(o => !o)}
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}>
              <span className="menu-icon">
                <span className="menu-line menu-line-1" />
                <span className="menu-line menu-line-2" />
                <span className="menu-line menu-line-3" />
              </span>
            </button>
            <div className="admin-topbar-divider" />
            <h2 className="admin-topbar-title">
              {orgNavGroups.flatMap(g => g.items).find(i => isActive(i.path))?.label || 'Dashboard'}
            </h2>
          </div>
          <div className="admin-topbar-right" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {countdown && (
              <div style={{
                background: '#fef3c7', color: '#b45309', padding: '6px 12px',
                borderRadius: '20px', fontSize: '0.8rem', fontWeight: 600,
                border: '1px solid #fde68a', display: 'flex', alignItems: 'center', gap: '6px',
                whiteSpace: 'nowrap'
              }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                  <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
                </svg>
                {countdown} left
              </div>
            )}
            <AdminProfileDropdown user={user} org={org} />
          </div>
        </header>
        <main className="admin-content">
          <Outlet context={{ org, role }} />
        </main>
      </div>
    </div>
  )
}

function AdminProfileDropdown({ user, org }: { user: any; org: (OrganizationData & { id: string }) | null }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <div className="admin-header-profile" ref={ref}>
      <button className="admin-profile-btn" onClick={() => setOpen(o => !o)}>
        <div className="admin-profile-avatar" style={{ background: '#f0fdf4', color: '#16a34a' }}>
          {user?.email?.charAt(0).toUpperCase() || 'U'}
        </div>
        <div className="admin-profile-info">
          <span className="admin-profile-name">{user?.email?.split('@')[0]}</span>
          <span className="admin-profile-role">{org?.name || 'Organization Admin'}</span>
        </div>
        <svg className={`admin-profile-chevron ${open ? 'open' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="admin-dropdown-menu">
          <div className="admin-dropdown-header">
            <div style={{ fontWeight: 600, fontSize: '.85rem', color: '#1e293b' }}>{user?.email?.split('@')[0]}</div>
            <div className="admin-dropdown-email">{user?.email}</div>
            {org?.uniqueId && (
              <div style={{ marginTop: 6, fontSize: '.8rem', color: '#008f37', fontWeight: 600 }}>
                Code: {org.uniqueId}
              </div>
            )}
          </div>
          <div className="admin-dropdown-divider" />
          <Link to="/org/admin/profile" className="admin-dropdown-item" onClick={() => setOpen(false)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            My Profile
          </Link>
          <button className="admin-dropdown-item" onClick={() => { signOut(auth); navigate('/'); setOpen(false) }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            Sign Out
          </button>
        </div>
      )}
    </div>
  )
}

export default OrgLayout
