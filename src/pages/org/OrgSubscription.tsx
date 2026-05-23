import { useState, useEffect } from 'react'
import { useOutletContext, Link } from 'react-router-dom'
import { deleteDoc, doc } from 'firebase/firestore'
import {
  getSubscriptionsByOrg, getAllSubscriptionPlans, getAllSubPlans,
  createSubscription, updateSubscription,
  type OrganizationData, type SubscriptionData,
  type SubscriptionPlanData, type SubPlanData
} from '../../services/firestore'
import { createHubtelPayment, getHubtelSettings } from '../../services/hubtel'
import { db } from '../../firebase'
import { getDaysLeft, getTrialDaysLeft, formatDate, getHubtelErrorMessage } from '../../services/utils'

function OrgSubscription() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const [subscriptions, setSubscriptions] = useState<(SubscriptionData & { id: string })[]>([])
  const [plans, setPlans] = useState<(SubscriptionPlanData & { id: string })[]>([])
  const [subPlans, setSubPlans] = useState<(SubPlanData & { id: string })[]>([])
  const [selectedPlan, setSelectedPlan] = useState<(SubscriptionPlanData & { id: string }) | null>(null)
  const [selectedSubPlan, setSelectedSubPlan] = useState<(SubPlanData & { id: string }) | null>(null)
  const [upgrading, setUpgrading] = useState(false)
  const [message, setMessage] = useState('')
  const [msgType, setMsgType] = useState<'success' | 'error'>('success')
  const [loading, setLoading] = useState(true)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [receiptSub, setReceiptSub] = useState<(SubscriptionData & { id: string }) | null>(null)
  const [showAllHistory, setShowAllHistory] = useState(false)

  useEffect(() => {
    if (!org?.id) {
      setLoading(false)
      return
    }
    Promise.all([
      getSubscriptionsByOrg(org.id),
      getAllSubscriptionPlans(),
      getAllSubPlans(),
    ]).then(([subs, p, sp]) => {
      setSubscriptions(subs)
      setPlans(p)
      setSubPlans(sp)
    }).catch(e => { console.error('Failed to load subscription data:', e); setMessage('Failed to load subscription data.') }).finally(() => setLoading(false))
  }, [org?.id])

  const activeSub = subscriptions.find(s => s.status === 'active' && s.paymentStatus === 'paid')
  const pendingSub = subscriptions.find(s => s.paymentStatus === 'unpaid' && s.status !== 'active')
  const isInTrial = getTrialDaysLeft(org?.createdAt) > 0
  const progressPercent = activeSub ? Math.min(100, Math.round((1 - getDaysLeft(activeSub.endDate) / (activeSub.durationMonths * 30)) * 100)) : 0

  const handlePayment = async (sub: SubscriptionData & { id: string }) => {
    setUpgrading(true)
    setMessage('')
    try {
      const hasPayment = await getHubtelSettings()
      if (!hasPayment) {
        // This is now less likely to trigger but kept as a safeguard
        throw new Error('Hubtel Payment API not configured. Please check your settings.')
      }

      console.log('Initiating Hubtel payment for subscription...', sub)

      const bookingId = 'sub_' + org.id + '_' + Date.now()
      const config = await createHubtelPayment({
        totalAmount: sub.totalAmount,
        description: `Subscription Renewal/Upgrade: ${sub.planName}`,
        returnUrl: `${window.location.origin}/org/payment-success?orgId=${org.id}&email=${encodeURIComponent(org.contactEmail || '')}`,
        bookingId,
        customerPhoneNumber: org.contactPhone || '',
      })

      if (config.checkoutUrl) {
        console.log('Redirecting directly to Hubtel checkout URL:', config.checkoutUrl)
        window.location.href = config.checkoutUrl
        return
      }

      if (config.clientReference) {
        // Load SDK if needed
        if (!(window as any).CheckoutSdk) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script')
            script.src = 'https://unified-pay.hubtel.com/js/v1/checkout.js'
            script.onload = () => resolve()
            script.onerror = () => reject(new Error('Failed to load Hubtel SDK'))
            document.body.appendChild(script)
          })
        }

        // Trigger Redirect
        console.log('Redirecting to Hubtel checkout via SDK...', config.clientReference)
        const sdk = (window as any).CheckoutSdk
        if (!sdk) throw new Error('Hubtel SDK not found on window.')

        sdk.redirect({
          purchaseInfo: {
            amount: config.totalAmount,
            purchaseDescription: config.description,
            customerPhoneNumber: config.customerPhoneNumber || org.contactPhone,
            clientReference: config.clientReference,
          },
          config: {
            branding: 'enabled',
            callbackUrl: config.callbackUrl,
            merchantAccount: config.merchantAccount,
            basicAuth: config.basicAuth,
            integrationType: 'External',
          },
        })
      } else {
        throw new Error('Failed to initialize payment. Please try again.')
      }
    } catch (err: any) {
      setMsgType('error')
      setMessage(getHubtelErrorMessage(err))
    } finally {
      setUpgrading(false)
    }
  }

  const handleUpgrade = async () => {
    if (!selectedPlan || !selectedSubPlan || !org?.id) return
    setUpgrading(true)
    setMessage('')
    let subIdToDelete: string | null = null
    try {
      const endDate = new Date()
      endDate.setMonth(endDate.getMonth() + (selectedPlan.durationMonths || 1))
      const subRef = await createSubscription({
        orgId: org.id,
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        busId: activeSub?.busId || '',
        busName: activeSub?.busName || '',
        seats: selectedSubPlan.seatCapacity,
        totalAmount: selectedSubPlan.price,
        durationMonths: selectedPlan.durationMonths || 1,
        startDate: new Date().toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0],
        status: 'pending',
        paymentStatus: 'unpaid',
        subPlanId: selectedSubPlan.id,
      })
      subIdToDelete = subRef.id
      
      const newSub = {
        id: subRef.id, orgId: org.id,
        planId: selectedPlan.id, planName: selectedPlan.name,
        busId: activeSub?.busId || '', busName: activeSub?.busName || '',
        seats: selectedSubPlan.seatCapacity, totalAmount: selectedSubPlan.price,
        durationMonths: selectedPlan.durationMonths || 1,
        startDate: new Date().toISOString().split('T')[0], endDate: endDate.toISOString().split('T')[0],
        status: 'pending', paymentStatus: 'unpaid', subPlanId: selectedSubPlan.id,
      } as SubscriptionData & { id: string }

      setMsgType('success')
      setMessage('Invoice created! Redirecting to payment...')
      
      await handlePayment(newSub)

      setSelectedPlan(null)
      setSelectedSubPlan(null)
      subIdToDelete = null
      getSubscriptionsByOrg(org.id).then(setSubscriptions).catch(e => console.error('Failed to refresh subs:', e))
    } catch (err: any) {
      if (subIdToDelete) {
        try { await deleteDoc(doc(db, 'subscriptions', subIdToDelete)) } catch {}
      }
      setMsgType('error')
      setMessage(getHubtelErrorMessage(err) || 'Failed to upgrade subscription.')
    } finally {
      setUpgrading(false)
    }
  }

  const handleCancel = async () => {
    if (!activeSub) return
    setUpgrading(true)
    setMessage('')
    try {
      await updateSubscription(activeSub.id, { status: 'cancelled' })
      setMsgType('success')
      setMessage('Subscription cancelled. You can resubscribe at any time.')
      setShowCancelConfirm(false)
      getSubscriptionsByOrg(org.id).then(setSubscriptions).catch(e => console.error('Failed to refresh subs:', e))
    } catch (err: any) {
      setMsgType('error')
      setMessage(err.message || 'Failed to cancel subscription.')
    } finally {
      setUpgrading(false)
    }
  }

  const filteredSubPlans = subPlans.filter(sp => !selectedPlan || sp.subscriptionPlanId === selectedPlan.id)

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading subscription...</p></div>
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h2 className="admin-page-title">Subscription</h2>
          <p className="admin-page-desc">Manage your organization's transport subscription plan.</p>
        </div>
        {activeSub && (
          <div className="admin-page-actions" style={{ gap: '8px' }}>
            <button className="admin-btn admin-btn-secondary" onClick={() => { setSelectedPlan(null); setSelectedSubPlan(null); setMessage('') }}
              style={{ padding: '10px 20px', fontSize: '.85rem' }}>
              Change Plan
            </button>
            <button className="admin-btn" onClick={() => setShowCancelConfirm(true)}
              style={{ padding: '10px 20px', fontSize: '.85rem', background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
              Cancel
            </button>
          </div>
        )}
      </div>

      {message && (
        <div style={{
          padding: '14px 18px', borderRadius: 10, marginBottom: 20, fontSize: '.9rem',
          background: msgType === 'error' ? '#fef2f2' : '#f0fdf4',
          color: msgType === 'error' ? '#991b1b' : '#065f46',
          border: `1px solid ${msgType === 'error' ? '#fecaca' : '#bbf7d0'}`,
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20" style={{ flexShrink: 0 }}>
            {msgType === 'error'
              ? <><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></>
              : <><path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><path d="M9 11l3 3L22 4" /></>}
          </svg>
          <span>{message}</span>
        </div>
      )}

      {!activeSub && subscriptions.length > 0 && (
        <div style={{
          padding: '14px 18px', borderRadius: 10, marginBottom: 20,
          background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12,
        }}>
          <span>
            <strong>No Active Subscription.</strong> Your previous{' '}
            {subscriptions[0]?.planName || 'plan'} has ended. Renew below to continue.
          </span>
          <span style={{ fontSize: '.85rem', color: '#92400e' }}>
            Last plan: {subscriptions[0]?.planName} &mdash; ended{' '}
            {subscriptions[0]?.endDate}
          </span>
        </div>
      )}

      {activeSub && (
        <>
          <div className="overview-stats" style={{ marginBottom: 24 }}>
            <div className="stat-card" style={{ borderLeft: '4px solid #008f37' }}>
              <div className="stat-header">
                <div className="stat-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                    <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              <div className="stat-value" style={{ color: '#16a34a' }}>{activeSub.planName}</div>
              <div className="stat-label">Current Plan</div>
            </div>
            <div className="stat-card">
              <div className="stat-header">
                <div className="stat-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                    <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" />
                  </svg>
                </div>
              </div>
              <div className="stat-value">{activeSub.seats}</div>
              <div className="stat-label">Seats</div>
            </div>
            <div className="stat-card">
              <div className="stat-header">
                <div className="stat-icon" style={{ background: '#fef3c7', color: '#d97706' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                    <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              <div className="stat-value" style={{
                color: getDaysLeft(activeSub.endDate) <= 7 ? '#dc2626' : getDaysLeft(activeSub.endDate) <= 30 ? '#d97706' : '#16a34a',
              }}>
                {getDaysLeft(activeSub.endDate)}d
              </div>
              <div className="stat-label">Days Remaining</div>
            </div>
            <div className="stat-card">
              <div className="stat-header">
                <div className="stat-icon" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                    <path d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              <div className="stat-value" style={{ fontSize: '1rem' }}>GH₵ {activeSub.totalAmount?.toLocaleString()}</div>
              <div className="stat-label">Amount Paid</div>
            </div>
          </div>

          <div className="admin-card" style={{ marginBottom: 24 }}>
            <div className="admin-card-header">
              <h3 className="admin-card-title">Subscription Details</h3>
              <span className="admin-status-badge" style={{
                background: '#d1fae5', color: '#065f46', padding: '4px 12px', borderRadius: 20, fontSize: '.75rem', fontWeight: 600,
              }}>Active</span>
            </div>
            <div className="admin-card-body" style={{ padding: '24px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginBottom: 24 }}>
                <div>
                  <p style={{ fontSize: '.75rem', color: '#9ca3af', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '.05em' }}>Plan</p>
                  <p style={{ fontSize: '1rem', fontWeight: 600, margin: 0, color: '#1a2332' }}>{activeSub.planName}</p>
                </div>
                <div>
                  <p style={{ fontSize: '.75rem', color: '#9ca3af', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '.05em' }}>Assigned Bus</p>
                  <p style={{ fontSize: '1rem', fontWeight: 600, margin: 0, color: '#1a2332' }}>{activeSub.busName || 'Not assigned'}</p>
                </div>
                <div>
                  <p style={{ fontSize: '.75rem', color: '#9ca3af', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '.05em' }}>Seats</p>
                  <p style={{ fontSize: '1rem', fontWeight: 600, margin: 0, color: '#1a2332' }}>{activeSub.seats}</p>
                </div>
                <div>
                  <p style={{ fontSize: '.75rem', color: '#9ca3af', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '.05em' }}>Duration</p>
                  <p style={{ fontSize: '1rem', fontWeight: 600, margin: 0, color: '#1a2332' }}>{activeSub.durationMonths} months</p>
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: '.85rem' }}>
                  <span style={{ color: '#6b7280' }}>Subscription Progress</span>
                  <span style={{ fontWeight: 600, color: '#1a2332' }}>{progressPercent}%</span>
                </div>
                <div style={{ width: '100%', height: 8, background: '#e5e7eb', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{
                    width: `${progressPercent}%`, height: '100%', borderRadius: 4,
                    background: progressPercent > 80 ? '#dc2626' : progressPercent > 60 ? '#d97706' : '#008f37',
                    transition: 'width .5s ease',
                  }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: '.75rem', color: '#9ca3af' }}>
                  <span>Started {activeSub.startDate}</span>
                  <span>Expires {activeSub.endDate}</span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, fontSize: '.85rem', color: '#6b7280' }}>
                <div style={{ padding: '12px 16px', background: '#f9fafb', borderRadius: 8 }}>
                  <span>Payment Status</span>
                  <span style={{ display: 'block', fontWeight: 600, color: '#16a34a', marginTop: 2 }}>{activeSub.paymentStatus}</span>
                </div>
                <div style={{ padding: '12px 16px', background: '#f9fafb', borderRadius: 8 }}>
                  <span>Subscription Status</span>
                  <span style={{ display: 'block', fontWeight: 600, color: '#16a34a', marginTop: 2 }}>{activeSub.status}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="admin-card" style={{ marginBottom: 24 }}>
            <div className="admin-card-header">
              <h3 className="admin-card-title">Change Plan / Upgrade</h3>
            </div>
            <div className="admin-card-body" style={{ padding: '24px' }}>
              <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: 20 }}>
                Select a new billing plan and tier to upgrade your current subscription.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 20 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 600, color: '#3a4758', marginBottom: 6 }}>Billing Plan</label>
                  <select value={selectedPlan?.id || ''}
                    onChange={e => { setSelectedPlan(plans.find(p => p.id === e.target.value) || null); setSelectedSubPlan(null) }}
                    className="admin-input" style={{ height: 44 }}>
                    <option value="">— Select a plan —</option>
                    {plans.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.durationMonths} months{p.discountPercent > 0 ? ` — ${p.discountPercent}% discount` : ''})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 600, color: '#3a4758', marginBottom: 6 }}>Tier</label>
                  <select value={selectedSubPlan?.id || ''}
                    onChange={e => setSelectedSubPlan(filteredSubPlans.find(sp => sp.id === e.target.value) || null)}
                    className="admin-input" style={{ height: 44 }}>
                    <option value="">— Select a tier —</option>
                    {filteredSubPlans.map(sp => (
                      <option key={sp.id} value={sp.id}>{sp.name} — GH₵ {sp.price.toLocaleString()} ({sp.seatCapacity} seats)</option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedPlan && selectedSubPlan && (
                <div style={{
                  background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)',
                  border: '1px solid #bbf7d0', borderRadius: 12, padding: '20px 24px', marginBottom: 20,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <p style={{ fontSize: '.75rem', color: '#16a34a', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '.05em', fontWeight: 600 }}>Upgrade Summary</p>
                      <p style={{ fontSize: '1rem', fontWeight: 600, margin: 0, color: '#065f46' }}>
                        {selectedPlan.name} — {selectedSubPlan.name}
                      </p>
                      <p style={{ fontSize: '.85rem', color: '#047857', margin: '4px 0 0' }}>
                        {selectedSubPlan.seatCapacity} seats • {selectedPlan.durationMonths} months
                        {selectedPlan.discountPercent > 0 && ` • ${selectedPlan.discountPercent}% discount`}
                      </p>
                      {activeSub && (
                        <p style={{ fontSize: '.8rem', color: '#6b7280', marginTop: '4px' }}>
                          Current plan: {activeSub.planName} — {activeSub.seats} seats
                        </p>
                      )}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ fontSize: '.75rem', color: '#16a34a', margin: '0 0 2px', textTransform: 'uppercase', letterSpacing: '.05em', fontWeight: 600 }}>New Total</p>
                      <p style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0, color: '#16a34a' }}>GH₵ {selectedSubPlan.price.toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              )}

              <button className="admin-btn admin-btn-primary" onClick={handleUpgrade}
                disabled={!selectedPlan || !selectedSubPlan || upgrading}
                style={{ padding: '12px 28px', fontSize: '.9rem' }}>
                {upgrading ? 'Creating Invoice...' : upgradeText(activeSub, selectedPlan, selectedSubPlan)}
              </button>
            </div>
          </div>
        </>
      )}

      {!activeSub && (
        <div className="admin-card" style={{ marginBottom: 24 }}>
          <div className="admin-card-header">
            <h3 className="admin-card-title">
              {subscriptions.length > 0 ? 'Renew Subscription' : isInTrial ? 'Subscribe During Trial' : 'Subscribe'}
            </h3>
            {isInTrial && (
              <span className="admin-status-badge" style={{
                background: '#eff6ff', color: '#1e40af', padding: '4px 12px', borderRadius: 20, fontSize: '.75rem', fontWeight: 600,
              }}>
                {getTrialDaysLeft(org?.createdAt)} day{getTrialDaysLeft(org?.createdAt) > 1 ? 's' : ''} left in trial
              </span>
            )}
          </div>
          <div className="admin-card-body" style={{ padding: '24px' }}>
            {isInTrial && (
              <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: 20 }}>
                Your 3-day free trial is active. Select a plan to subscribe before it expires.
              </p>
            )}
            {!isInTrial && subscriptions.length === 0 && (
              <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: 20 }}>
                Your organization does not have an active subscription plan. Select a plan to get started.
              </p>
            )}
            {!isInTrial && subscriptions.length > 0 && (
              <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: 20 }}>
                Your previous plan ({subscriptions[0]?.planName}) has ended. Select a plan to renew.
              </p>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 20 }}>
              <div>
                <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 600, color: '#3a4758', marginBottom: 6 }}>Billing Plan</label>
                <select value={selectedPlan?.id || ''}
                  onChange={e => { setSelectedPlan(plans.find(p => p.id === e.target.value) || null); setSelectedSubPlan(null) }}
                  className="admin-input" style={{ height: 44 }}>
                  <option value="">— Select a plan —</option>
                  {plans.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.durationMonths} months{p.discountPercent > 0 ? ` — ${p.discountPercent}% discount` : ''})</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 600, color: '#3a4758', marginBottom: 6 }}>Tier</label>
                <select value={selectedSubPlan?.id || ''}
                  onChange={e => setSelectedSubPlan(filteredSubPlans.find(sp => sp.id === e.target.value) || null)}
                  className="admin-input" style={{ height: 44 }}>
                  <option value="">— Select a tier —</option>
                  {filteredSubPlans.map(sp => (
                    <option key={sp.id} value={sp.id}>{sp.name} — GH₵ {sp.price.toLocaleString()} ({sp.seatCapacity} seats)</option>
                  ))}
                </select>
              </div>
            </div>

            {selectedPlan && selectedSubPlan && (
              <div style={{
                background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)',
                border: '1px solid #bbf7d0', borderRadius: 12, padding: '20px 24px', marginBottom: 20,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <p style={{ fontSize: '.75rem', color: '#16a34a', margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '.05em', fontWeight: 600 }}>Subscription Summary</p>
                    <p style={{ fontSize: '1rem', fontWeight: 600, margin: 0, color: '#065f46' }}>
                      {selectedPlan.name} — {selectedSubPlan.name}
                    </p>
                    <p style={{ fontSize: '.85rem', color: '#047857', margin: '4px 0 0' }}>
                      {selectedSubPlan.seatCapacity} seats • {selectedPlan.durationMonths} months
                      {selectedPlan.discountPercent > 0 && ` • ${selectedPlan.discountPercent}% discount`}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontSize: '.75rem', color: '#16a34a', margin: '0 0 2px', textTransform: 'uppercase', letterSpacing: '.05em', fontWeight: 600 }}>Total</p>
                    <p style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0, color: '#16a34a' }}>GH₵ {selectedSubPlan.price.toLocaleString()}</p>
                  </div>
                </div>
              </div>
            )}

            <button className="admin-btn admin-btn-primary" onClick={handleUpgrade}
              disabled={!selectedPlan || !selectedSubPlan || upgrading}
              style={{ padding: '12px 28px', fontSize: '.9rem' }}>
              {upgrading ? 'Creating Invoice...' : subscriptions.length > 0 ? 'Renew Subscription' : 'Subscribe'}
            </button>
          </div>
        </div>
      )}

      {pendingSub && !activeSub && (
        <div style={{
          padding: '14px 18px', borderRadius: 10, marginBottom: 20,
          background: '#fefce8', border: '1px solid #fde68a', color: '#92400e',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12,
        }}>
          <span><strong>Payment Pending.</strong> Complete your payment to activate the subscription.</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button 
              onClick={() => handlePayment(pendingSub)} 
              disabled={upgrading}
              className="modal-submit" 
              style={{ border: 'none', cursor: 'pointer', fontSize: '.85rem', padding: '8px 20px' }}
            >
              {upgrading ? 'Processing...' : 'Pay Now'}
            </button>
            <Link to="/org/admin/dashboard"
              className="admin-btn admin-btn-secondary"
              style={{ padding: '8px 20px', fontSize: '.85rem', textDecoration: 'none' }}
            >
              Pay Later
            </Link>
          </div>
        </div>
      )}

      {/* Payment History */}
      {subscriptions.length > 1 && (
        <div className="admin-table-card">
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e6ea', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: '.95rem' }}>
              Payment & Subscription History ({subscriptions.length})
            </h3>
            {subscriptions.length > 5 && (
              <button className="admin-btn admin-btn-sm" onClick={() => setShowAllHistory(v => !v)} style={{ fontSize: '.75rem' }}>
                {showAllHistory ? 'Show Less' : `Show All (${subscriptions.length})`}
              </button>
            )}
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Plan</th>
                  <th>Seats</th>
                  <th>Amount</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Invoice</th>
                </tr>
              </thead>
              <tbody>
                {(showAllHistory ? subscriptions : subscriptions.slice(-5)).map(s => (
                  <tr key={s.id}>
                    <td data-label="Plan" style={{ fontWeight: 500 }}>{s.planName}</td>
                    <td data-label="Seats">{s.seats}</td>
                    <td data-label="Amount" style={{ fontWeight: 600 }}>GH₵ {s.totalAmount?.toLocaleString()}</td>
                    <td data-label="Start" style={{ whiteSpace: 'nowrap', fontSize: '.85rem' }}>{formatDate(s.startDate)}</td>
                    <td data-label="End" style={{ whiteSpace: 'nowrap', fontSize: '.85rem' }}>{formatDate(s.endDate)}</td>
                    <td data-label="Status">
                      <span className="admin-status-badge" style={{
                        background: s.status === 'active' ? '#d1fae5' : s.status === 'pending' ? '#fef3c7' : s.status === 'expired' ? '#fee2e2' : '#f3e8ff',
                        color: s.status === 'active' ? '#065f46' : s.status === 'pending' ? '#92400e' : s.status === 'expired' ? '#991b1b' : '#6b21a8',
                      }}>
                        {s.status === 'active' && s.paymentStatus === 'paid' ? 'Active' : s.status}
                      </span>
                    </td>
                    <td data-label="Payment">
                      <span className="admin-status-badge" style={{
                        background: s.paymentStatus === 'paid' ? '#d1fae5' : '#fef3c7',
                        color: s.paymentStatus === 'paid' ? '#065f46' : '#92400e',
                        fontSize: '.75rem',
                      }}>
                        {s.paymentStatus}
                      </span>
                    </td>
                    <td data-label="Invoice">
                      <button
                        className="admin-btn admin-btn-sm"
                        onClick={() => setReceiptSub(s)}
                        style={{ fontSize: '.75rem', padding: '4px 8px' }}
                      >
                        Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Notifications info */}
      <div className="admin-card" style={{ marginTop: '24px' }}>
        <div className="admin-card-header">
          <h3 className="admin-card-title">Subscription Notifications</h3>
        </div>
        <div className="admin-card-body" style={{ padding: '24px' }}>
          <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: '16px' }}>
            You will receive email notifications about your subscription status, including:
          </p>
          <ul style={{ padding: '0 0 0 16px', margin: 0 }}>
            {['Payment confirmation with invoice', 'Subscription renewal reminders (7 days before expiry)', 'Payment failure alerts', 'Subscription cancellation confirmation'].map((item, i) => (
              <li key={i} style={{ padding: '4px 0', fontSize: '.85rem', color: '#4b5563' }}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Cancel Confirmation Modal */}
      {showCancelConfirm && (
        <div className="admin-modal-overlay">
          <div className="admin-modal" style={{ maxWidth: '420px' }}>
            <div className="admin-modal-header">
              <h3>Cancel Subscription</h3>
              <button className="admin-modal-close" onClick={() => setShowCancelConfirm(false)}>&times;</button>
            </div>
            <div className="admin-modal-body">
              <div style={{ background: '#fef3c7', color: '#92400e', padding: '12px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.85rem' }}>
                Are you sure you want to cancel your subscription? Your access will continue until the end of the current billing period.
              </div>
              {activeSub && (
                <div style={{ fontSize: '0.85rem', color: '#6b7280' }}>
                  <p><strong>Plan:</strong> {activeSub.planName}</p>
                  <p><strong>Expires:</strong> {formatDate(activeSub.endDate)}</p>
                  <p><strong>Seats:</strong> {activeSub.seats}</p>
                </div>
              )}
            </div>
            <div className="admin-modal-footer">
              <button className="admin-btn admin-btn-secondary" onClick={() => setShowCancelConfirm(false)}>Keep Subscription</button>
              <button className="admin-btn" onClick={handleCancel} disabled={upgrading}
                style={{ background: '#dc2626', color: '#fff', border: 'none' }}>
                {upgrading ? 'Cancelling...' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {receiptSub && (
        <div className="admin-modal-overlay" onClick={() => setReceiptSub(null)}>
          <div className="receipt-modal-content" onClick={e => e.stopPropagation()} style={{ overflow: 'auto' }}>
            <button className="modal-close" onClick={() => setReceiptSub(null)}>&times;</button>
            <div className="receipt-card" id="receipt-print-area">
              <div className="receipt-header">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="receipt-success-icon">
                  <path d="M21.801 10A10 10 0 1 1 17 3.335" />
                  <path d="m9 11 3 3L22 4" />
                </svg>
                <h2>Payment Receipt</h2>
                <p>Subscription {receiptSub.paymentStatus === 'paid' ? 'Payment Confirmed' : 'Invoice'}</p>
              </div>
              <div className="receipt-body">
                <div className="receipt-ticket">
                  <div className="ticket-top" style={{ padding: '24px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                      <div>
                        <span className="city-label" style={{ marginBottom: 2 }}>Organization</span>
                        <h3 style={{ fontSize: '1.2rem', color: '#0f172a', margin: 0 }}>{org?.name || '—'}</h3>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span className="city-label" style={{ marginBottom: 2 }}>Status</span>
                        <span style={{
                          display: 'inline-block', padding: '2px 10px', borderRadius: 12,
                          fontSize: '.75rem', fontWeight: 600,
                          background: receiptSub.paymentStatus === 'paid' ? '#d1fae5' : '#fef3c7',
                          color: receiptSub.paymentStatus === 'paid' ? '#065f46' : '#92400e',
                        }}>
                          {receiptSub.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
                        </span>
                      </div>
                    </div>
                    <div className="ticket-divider" style={{ margin: '0 -8px', color: '#cbd5e1', textAlign: 'center', borderTop: '2px dashed #e2e8f0', padding: '16px 0' }}>
                      <span className="city-label" style={{ marginBottom: 6 }}>Subscription Plan</span>
                      <h3 style={{ fontSize: '1.3rem', color: '#0f172a', margin: 0 }}>{receiptSub.planName}</h3>
                    </div>
                  </div>
                  <div className="ticket-notch-left"></div>
                  <div className="ticket-notch-right"></div>
                  <div className="ticket-bottom">
                    <div className="ticket-details-grid">
                      <div className="detail-item">
                        <span className="detail-label">Seats</span>
                        <span className="detail-value">{receiptSub.seats}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">Duration</span>
                        <span className="detail-value">{receiptSub.durationMonths} months</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">Start Date</span>
                        <span className="detail-value">{formatDate(receiptSub.startDate)}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">End Date</span>
                        <span className="detail-value">{formatDate(receiptSub.endDate)}</span>
                      </div>
                      <div className="detail-item" style={{ gridColumn: '1 / -1' }}>
                        <span className="detail-label">Amount Paid</span>
                        <span className="detail-value price-value" style={{ fontSize: '1.3rem' }}>GH₵ {receiptSub.totalAmount?.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="receipt-footer-info">
                  <p><strong>Receipt Ref:</strong> {receiptSub.id?.toUpperCase() || '—'}</p>
                  <p>A copy of this receipt has been sent to <strong>{org?.contactEmail || ''}</strong></p>
                </div>
              </div>
            </div>
            <div className="receipt-actions">
              <button className="btn-print" onClick={() => window.print()}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="6 9 6 2 18 2 18 9" />
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                  <rect x="6" y="14" width="12" height="8" />
                </svg>
                Print Receipt
              </button>
              <button className="btn-done" onClick={() => setReceiptSub(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function upgradeText(activeSub: (SubscriptionData & { id: string }) | undefined, selectedPlan: (SubscriptionPlanData & { id: string }) | null, selectedSubPlan: (SubPlanData & { id: string }) | null) {
  if (!selectedPlan || !selectedSubPlan) return 'Create Upgrade Invoice'
  if (activeSub) {
    const isSameTier = activeSub.subPlanId === selectedSubPlan.id
    const isSamePlan = activeSub.planId === selectedPlan.id
    if (isSameTier && isSamePlan) return 'Resubscribe'
    if (selectedSubPlan.price > (activeSub.totalAmount || 0)) return 'Upgrade & Pay Difference'
  }
  return 'Create Upgrade Invoice'
}

export default OrgSubscription
