import { useEffect, useState, useCallback } from 'react'
import { doc, getDoc, setDoc, collection, getDocs, query, limit, orderBy, writeBatch } from 'firebase/firestore'
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth'
import { db, auth } from '../../firebase'
import { getContactSettings, saveContactSettings, type ContactSettings } from '../../services/firestore'

const DB_COLLECTIONS = [
  'activity_logs', 'attendance',
  'bookings', 'cities', 'corporate_hires', 'departments', 'drivers',
  'employees', 'hire_services', 'notifications', 'organizations',
  'routes', 'schedules', 'sms_history', 'sub_plans',
  'subscription_plans', 'subscriptions', 'terminals', 'users',
]

type RevealTarget = 'paySecret' | 'smsSecret' | 'smtpPass' | null

function SettingsPage() {
  const [payClientId, setPayClientId] = useState(import.meta.env.VITE_HUBTEL_CLIENT_ID || 'r8R69rE')
  const [payClientSecret, setPayClientSecret] = useState(import.meta.env.VITE_HUBTEL_CLIENT_SECRET || '8d37ea24a4934fe59e00f6742d5d2292')
  const [payMerchantAccount, setPayMerchantAccount] = useState(import.meta.env.VITE_HUBTEL_MERCHANT_ACCOUNT || '')
  const [smsClientId, setSmsClientId] = useState(import.meta.env.VITE_HUBTEL_CLIENT_ID || 'r8R69rE')
  const [smsClientSecret, setSmsClientSecret] = useState(import.meta.env.VITE_HUBTEL_CLIENT_SECRET || '8d37ea24a4934fe59e00f6742d5d2292')
  const [senderName, setSenderName] = useState('')
  const [smtpHost, setSmtpHost] = useState('')
  const [smtpPort, setSmtpPort] = useState('587')
  const [smtpUser, setSmtpUser] = useState('')
  const [smtpPass, setSmtpPass] = useState('')
  const [smtpFrom, setSmtpFrom] = useState('')
  const [contact, setContact] = useState<ContactSettings>({ phones: [''], emails: [''], whatsapp: '' })
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  // Reveal password confirmation
  const [revealTarget, setRevealTarget] = useState<RevealTarget>(null)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [confirmError, setConfirmError] = useState('')
  const [confirming, setConfirming] = useState(false)

  // Track which secrets are currently revealed
  const [revealed, setRevealed] = useState<Set<string>>(new Set())

  // Clear data state
  const [clearDataAuth, setClearDataAuth] = useState(false)
  const [clearDataPw, setClearDataPw] = useState('')
  const [clearDataPwError, setClearDataPwError] = useState('')
  const [clearDataPwLoading, setClearDataPwLoading] = useState(false)
  const [collectionCounts, setCollectionCounts] = useState<Record<string, number>>({})
  const [countsLoading, setCountsLoading] = useState(false)
  const [selCollection, setSelCollection] = useState<string | null>(null)
  const [selDocs, setSelDocs] = useState<Record<string, any>[]>([])
  const [selDocsLoading, setSelDocsLoading] = useState(false)
  const [selIds, setSelIds] = useState<Set<string>>(new Set())
  const [clearDeleting, setClearDeleting] = useState(false)
  const [clearConfirmDelete, setClearConfirmDelete] = useState(false)
  const [clearMsg, setClearMsg] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const [paySnap, smsSnap, emailSnap] = await Promise.all([
          getDoc(doc(db, 'settings', 'hubtel_payment')),
          getDoc(doc(db, 'settings', 'hubtel_sms')),
          getDoc(doc(db, 'settings', 'email')),
        ])
        if (paySnap.exists()) {
          const d = paySnap.data()
          setPayClientId(d.clientId || import.meta.env.VITE_HUBTEL_CLIENT_ID || 'r8R69rE')
          setPayClientSecret(d.clientSecret || import.meta.env.VITE_HUBTEL_CLIENT_SECRET || '8d37ea24a4934fe59e00f6742d5d2292')
          setPayMerchantAccount(d.merchantAccount || import.meta.env.VITE_HUBTEL_MERCHANT_ACCOUNT || '')
        }
        if (smsSnap.exists()) {
          const d = smsSnap.data()
          setSmsClientId(d.clientId || import.meta.env.VITE_HUBTEL_CLIENT_ID || 'r8R69rE')
          setSmsClientSecret(d.clientSecret || import.meta.env.VITE_HUBTEL_CLIENT_SECRET || '8d37ea24a4934fe59e00f6742d5d2292')
          setSenderName(d.senderName || 'Mondford')
        }
        if (emailSnap.exists()) {
          const d = emailSnap.data()
          setSmtpHost(d.host || '')
          setSmtpPort(d.port || '587')
          setSmtpUser(d.user || '')
          setSmtpPass(d.pass || '')
          setSmtpFrom(d.from || '')
        }
        const c = await getContactSettings()
        setContact(c)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setMessage('')
    try {
      await Promise.all([
        setDoc(doc(db, 'settings', 'hubtel_payment'), {
          clientId: payClientId,
          clientSecret: payClientSecret,
          merchantAccount: payMerchantAccount,
          updatedAt: new Date().toISOString(),
        }),
        setDoc(doc(db, 'settings', 'hubtel_sms'), {
          clientId: smsClientId,
          clientSecret: smsClientSecret,
          senderName,
          updatedAt: new Date().toISOString(),
        }),
        setDoc(doc(db, 'settings', 'email'), {
          host: smtpHost,
          port: smtpPort,
          user: smtpUser,
          pass: smtpPass,
          from: smtpFrom,
          updatedAt: new Date().toISOString(),
        }),
        saveContactSettings(contact),
      ])
      setMessage('All settings saved successfully.')
    } catch (err: any) {
      setMessage(err.message || 'Failed to save settings.')
    } finally {
      setSaving(false)
    }
  }

  const handleReveal = async () => {
    if (!revealTarget || !auth.currentUser?.email) return
    setConfirmError('')
    setConfirming(true)
    try {
      const credential = EmailAuthProvider.credential(auth.currentUser.email, confirmPassword)
      await reauthenticateWithCredential(auth.currentUser, credential)
      setRevealed(prev => new Set(prev).add(revealTarget))
      setRevealTarget(null)
      setConfirmPassword('')
    } catch (err: any) {
      setConfirmError(err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password'
        ? 'Incorrect password.'
        : err.message || 'Verification failed.')
    } finally {
      setConfirming(false)
    }
  }

  const handleHide = (target: string) => {
    setRevealed(prev => {
      const next = new Set(prev)
      next.delete(target)
      return next
    })
  }

  const renderPasswordField = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    target: string,
    placeholder: string,
  ) => {
    const isVisible = revealed.has(target)
    return (
      <div className="admin-form-group">
        <label>{label}</label>
        <div className="password-field-wrap">
          <input
            type={isVisible ? 'text' : 'password'}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={placeholder}
          />
          <button
            type="button"
            className="password-toggle-btn"
            onClick={() => {
              if (isVisible) handleHide(target)
              else setRevealTarget(target as RevealTarget)
            }}
            title={isVisible ? 'Hide' : 'Show'}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="18" height="18">
              {isVisible ? (
                <>
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                  <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                </>
              ) : (
                <>
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </>
              )}
            </svg>
          </button>
        </div>
      </div>
    )
  }

  // Clear data
  const fetchCounts = useCallback(async () => {
    setCountsLoading(true)
    const counts: Record<string, number> = {}
    for (const name of DB_COLLECTIONS) {
      try { const snap = await getDocs(query(collection(db, name), limit(1000))); counts[name] = snap.size }
      catch { counts[name] = -1 }
    }
    setCollectionCounts(counts); setCountsLoading(false)
  }, [])

  useEffect(() => { if (clearDataAuth) fetchCounts() }, [clearDataAuth, fetchCounts])

  const handleClearDataAuth = async () => {
    if (!auth.currentUser?.email) return
    setClearDataPwError(''); setClearDataPwLoading(true)
    try {
      const credential = EmailAuthProvider.credential(auth.currentUser.email, clearDataPw)
      await reauthenticateWithCredential(auth.currentUser, credential)
      setClearDataAuth(true); setClearDataPw('')
    } catch (err: any) {
      setClearDataPwError(err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' ? 'Incorrect password.' : err.message || 'Verification failed.')
    } finally { setClearDataPwLoading(false) }
  }

  const openCollection = async (name: string) => {
    setSelCollection(name); setSelDocsLoading(true); setSelIds(new Set()); setClearMsg('')
    try {
      const snap = await getDocs(query(collection(db, name), orderBy('__name__'), limit(100)))
      setSelDocs(snap.docs.map(d => ({ _id: d.id, ...d.data() })))
    } catch {
      try { const snap = await getDocs(query(collection(db, name), limit(100))); setSelDocs(snap.docs.map(d => ({ _id: d.id, ...d.data() }))) }
      catch { setSelDocs([]) }
    } finally { setSelDocsLoading(false) }
  }

  const toggleSel = (id: string) => setSelIds(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })

  const toggleSelAll = () => {
    if (selIds.size === selDocs.length) setSelIds(new Set())
    else setSelIds(new Set(selDocs.map(d => d._id)))
  }

  const handleClearDelete = async () => {
    if (!selCollection || selIds.size === 0) return
    setClearDeleting(true); setClearMsg('')
    try {
      const ids = Array.from(selIds)
      const batch = writeBatch(db)
      ids.forEach(id => batch.delete(doc(db, selCollection, id)))
      await batch.commit()
      setClearMsg(`Deleted ${ids.length} document(s) from "${selCollection}".`)
      setSelIds(new Set()); setClearConfirmDelete(false)
      await openCollection(selCollection); await fetchCounts()
    } catch (err: any) { setClearMsg(err.message || 'Delete failed.') }
    finally { setClearDeleting(false) }
  }

  const DETAIL_COLLS = new Set(['users', 'organizations', 'employees'])
  const COLL_FIELDS: Record<string, { label: string; key: string; render?: (v: any) => string }[]> = {
    users: [
      { label: 'Name', key: 'displayName' },
      { label: 'Email', key: 'email' },
      { label: 'Role', key: 'role' },
      { label: 'Phone', key: 'phone' },
      { label: 'Org ID', key: 'orgId' },
      { label: 'Active', key: 'isActive', render: v => v ? 'Yes' : 'No' },
    ],
    organizations: [
      { label: 'Org Name', key: 'name' },
      { label: 'Email', key: 'email' },
      { label: 'Phone', key: 'phone' },
      { label: 'Code', key: 'code' },
      { label: 'Address', key: 'address' },
    ],
    employees: [
      { label: 'Full Name', key: 'fullName' },
      { label: 'Email', key: 'email' },
      { label: 'Phone', key: 'phone' },
      { label: 'Role', key: 'role' },
      { label: 'Department', key: 'departmentId' },
      { label: 'Org ID', key: 'orgId' },
    ],
  }

  if (loading) {
    return (
      <div className="admin-loading" style={{ minHeight: 400 }}>
        <div className="spinner" />
      </div>
    )
  }

  return (
    <div className="settings-page">
      <div className="admin-page-header">
        <p className="admin-page-desc">Configure third-party integrations for your transport system.</p>
      </div>

      <form onSubmit={handleSave}>
        {message && (
          <div className={`settings-msg ${message.includes('success') ? 'success' : 'error'}`}>
            {message}
          </div>
        )}

        <div className="settings-section">
          <div className="settings-section-header">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="24" height="24">
              <path d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
            <div>
              <h3>Hubtel Payment API</h3>
              <p>Credentials for processing mobile money payments via Hubtel Checkout.</p>
            </div>
          </div>
          <div className="admin-form-group">
            <label>Payment Merchant Account Number (Numeric)</label>
            <input type="text" value={payMerchantAccount} onChange={e => setPayMerchantAccount(e.target.value)} placeholder="e.g. 12345" />
            <span className="admin-form-hint">The numeric Account Number from your Hubtel Dashboard.</span>
          </div>
          <div className="admin-form-group">
            <label>Payment Client ID (API ID)</label>
            <input type="text" value={payClientId} onChange={e => setPayClientId(e.target.value)} placeholder="Hubtel payment client ID" />
          </div>
          {renderPasswordField('Payment Client Secret', payClientSecret, setPayClientSecret, 'paySecret', 'Hubtel payment client secret')}
        </div>

        <div className="settings-section">
          <div className="settings-section-header">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="24" height="24">
              <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z" />
            </svg>
            <div>
              <h3>Hubtel SMS API</h3>
              <p>Separate credentials for sending SMS notifications.</p>
            </div>
          </div>
          <div className="admin-form-group">
            <label>SMS Client ID</label>
            <input type="text" value={smsClientId} onChange={e => setSmsClientId(e.target.value)} placeholder="Hubtel SMS client ID" />
          </div>
          {renderPasswordField('SMS Client Secret', smsClientSecret, setSmsClientSecret, 'smsSecret', 'Hubtel SMS client secret')}
          <div className="admin-form-group">
            <label>SMS Sender Name</label>
            <input type="text" value={senderName} onChange={e => setSenderName(e.target.value)} placeholder="e.g. MondfordTrans" maxLength={11} />
            <span className="admin-form-hint">Max 11 characters. This will appear as the SMS sender ID.</span>
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-section-header">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="24" height="24">
              <path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <div>
              <h3>Email Notifications (SMTP)</h3>
              <p>Configure SMTP to send booking confirmations and receipts via email.</p>
            </div>
          </div>

          <div className="admin-form-group">
            <label>SMTP Host</label>
            <input type="text" value={smtpHost} onChange={e => setSmtpHost(e.target.value)} placeholder="e.g. smtp.gmail.com" />
          </div>

          <div className="admin-form-group" style={{ display: 'inline-block', width: '48%', marginRight: '4%' }}>
            <label>SMTP Port</label>
            <input type="text" value={smtpPort} onChange={e => setSmtpPort(e.target.value)} placeholder="587" />
          </div>

          <div className="admin-form-group" style={{ display: 'inline-block', width: '48%' }}>
            <label>From Email</label>
            <input type="email" value={smtpFrom} onChange={e => setSmtpFrom(e.target.value)} placeholder="noreply@mondfordtransport.com" />
          </div>

          <div className="admin-form-group">
            <label>SMTP Username</label>
            <input type="text" value={smtpUser} onChange={e => setSmtpUser(e.target.value)} placeholder="your@email.com" />
          </div>

          {renderPasswordField('SMTP Password', smtpPass, setSmtpPass, 'smtpPass', 'App password or SMTP password')}
        </div>

        <div className="settings-section">
          <div className="settings-section-header">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="24" height="24">
              <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z" />
              <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
            </svg>
            <div>
              <h3>Contact Information</h3>
              <p>Phone numbers, emails, and WhatsApp number shown on the website.</p>
            </div>
          </div>

          <div className="admin-form-group">
            <label>Phone Numbers (one per line)</label>
            <textarea
              className="admin-input" rows={3}
              value={contact.phones.join('\n')}
              onChange={e => setContact(c => ({ ...c, phones: e.target.value.split('\n').filter(Boolean) }))}
              placeholder="+233243762748"
              style={{ resize: 'vertical' }}
            />
          </div>

          <div className="admin-form-group">
            <label>Email Addresses (one per line)</label>
            <textarea
              className="admin-input" rows={3}
              value={contact.emails.join('\n')}
              onChange={e => setContact(c => ({ ...c, emails: e.target.value.split('\n').filter(Boolean) }))}
              placeholder="info@mondfordtransport.com"
              style={{ resize: 'vertical' }}
            />
          </div>

          <div className="admin-form-group">
            <label>WhatsApp Number</label>
            <input type="text" value={contact.whatsapp}
              onChange={e => setContact(c => ({ ...c, whatsapp: e.target.value }))}
              placeholder="+233243762748" />
            <span className="admin-form-hint">This is used for the floating WhatsApp button.</span>
          </div>
        </div>

        <div className="admin-form-actions">
          <button type="submit" className="admin-save-btn" disabled={saving}>
            {saving ? 'Saving...' : 'Save All Settings'}
          </button>
        </div>
      </form>

      {/* ─── Clear Database Data ─── */}
      <div className="settings-section" style={{ marginTop: 32, border: '1px solid #fecaca', borderRadius: 12 }}>
        <div className="settings-section-header">
          <svg viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="1.5" width="24" height="24">
            <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          <div>
            <h3 style={{ color: '#dc2626' }}>Clear Database Data</h3>
            <p>Browse and permanently delete records from any collection. Password required.</p>
          </div>
        </div>

        {!clearDataAuth ? (
          <div style={{ maxWidth: 400, marginTop: 16 }}>
            {clearDataPwError && <div className="admin-error-message" style={{ marginBottom: 12 }}>{clearDataPwError}</div>}
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="password" value={clearDataPw} onChange={e => setClearDataPw(e.target.value)}
                placeholder="Enter admin password to proceed" autoFocus={!clearDataAuth}
                onKeyDown={e => e.key === 'Enter' && handleClearDataAuth()}
                style={{ flex: 1, padding: '10px 14px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: '.9rem' }} />
              <button className="admin-btn" onClick={handleClearDataAuth} disabled={clearDataPwLoading || !clearDataPw}
                style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: 8, fontSize: '.85rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                {clearDataPwLoading ? 'Verifying...' : 'Unlock'}
              </button>
            </div>
          </div>
        ) : countsLoading ? (
          <div className="admin-loading-inline" style={{ padding: 24 }}><div className="spinner" /><p>Loading collections...</p></div>
        ) : !selCollection ? (
          <div className="admin-table-wrap" style={{ marginTop: 16 }}>
            <table className="admin-table">
              <thead><tr><th>Collection</th><th style={{ width: 100 }}>Documents</th><th style={{ width: 100 }}></th></tr></thead>
              <tbody>
                {DB_COLLECTIONS.filter(n => collectionCounts[n] !== -1).map(name => (
                  <tr key={name}>
                    <td><div className="admin-cell-name" style={{ fontFamily: 'monospace' }}>{name}</div></td>
                    <td><span className={`admin-status ${collectionCounts[name] === 0 ? 'admin-status-cancelled' : 'admin-status-confirmed'}`}>{collectionCounts[name]}</span></td>
                    <td>
                      <button className="admin-btn" onClick={() => openCollection(name)}
                        style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '6px 14px', borderRadius: 6, fontSize: '.8rem', cursor: 'pointer' }}>View Data</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <button className="admin-btn" onClick={() => { setSelCollection(null); setSelDocs([]); setSelIds(new Set()); setClearMsg('') }}
                style={{ background: '#6b7280', color: '#fff', border: 'none', padding: '6px 14px', borderRadius: 6, fontSize: '.8rem', cursor: 'pointer' }}>&larr; Back</button>
              <strong style={{ fontFamily: 'monospace' }}>{selCollection}</strong>
              <span style={{ fontSize: '.85rem', color: '#6b7280' }}>({selDocs.length} docs)</span>
            </div>
            {clearMsg && <div style={{ padding: '8px 12px', borderRadius: 8, marginBottom: 12, fontSize: '.85rem', background: clearMsg.startsWith('Deleted') ? '#d1fae5' : '#fef2f2', color: clearMsg.startsWith('Deleted') ? '#065f46' : '#991b1b' }}>{clearMsg}</div>}
            {selDocsLoading ? (
              <div className="admin-loading-inline" style={{ padding: 24 }}><div className="spinner" /><p>Loading documents...</p></div>
            ) : selDocs.length === 0 ? (
              <p style={{ color: '#9ca3af', textAlign: 'center', padding: 20 }}>Empty collection.</p>
            ) : (
              <div className="admin-card" style={{ padding: 0 }}>
                <div style={{ padding: '10px 16px', borderBottom: '1px solid #e2e6ea', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '.85rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={selIds.size === selDocs.length && selDocs.length > 0} onChange={toggleSelAll} />
                    Select All ({selDocs.length})
                  </label>
                  {selIds.size > 0 && (
                    <button className="admin-btn" onClick={() => setClearConfirmDelete(true)}
                      style={{ background: '#dc2626', color: '#fff', border: 'none', padding: '6px 14px', borderRadius: 6, fontSize: '.8rem', cursor: 'pointer' }}>Delete ({selIds.size})</button>
                  )}
                </div>
                <div style={{ maxHeight: 400, overflowY: 'auto' }}>
                  {DETAIL_COLLS.has(selCollection) ? (
                    <table className="admin-table">
                      <thead><tr><th style={{ width: 40 }}></th>
                        {COLL_FIELDS[selCollection].map(f => <th key={f.key}>{f.label}</th>)}
                      </tr></thead>
                      <tbody>
                        {selDocs.map(d => (
                          <tr key={d._id}>
                            <td><input type="checkbox" checked={selIds.has(d._id)} onChange={() => toggleSel(d._id)} /></td>
                            {COLL_FIELDS[selCollection].map(f => (
                              <td key={f.key} style={{ fontSize: '.85rem', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {f.render ? f.render(d[f.key]) : d[f.key] ?? '-'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                  <table className="admin-table">
                    <thead><tr><th style={{ width: 40 }}></th><th>ID</th><th>Preview</th></tr></thead>
                    <tbody>
                      {selDocs.map(d => {
                        const preview = Object.entries(d).filter(([k]) => k !== '_id').slice(0, 3).map(([k, v]) => `${k}: ${typeof v === 'object' && v !== null ? JSON.stringify(v).slice(0, 60) : String(v).slice(0, 60)}`).join(', ')
                        return (
                          <tr key={d._id}>
                            <td><input type="checkbox" checked={selIds.has(d._id)} onChange={() => toggleSel(d._id)} /></td>
                            <td style={{ fontFamily: 'monospace', fontSize: '.8rem', maxWidth: 200, wordBreak: 'break-all' }}>{d._id}</td>
                            <td style={{ fontSize: '.8rem', color: '#6b7280', maxWidth: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{preview || '(empty)'}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {clearConfirmDelete && (
        <div className="modal-overlay" onClick={() => setClearConfirmDelete(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <button className="modal-close" onClick={() => setClearConfirmDelete(false)}>&times;</button>
            <div className="modal-header">
              <div style={{ width: 48, height: 48, borderRadius: 12, background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="1.5" width="24" height="24"><path d="M12 9v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
              <h2>Confirm Deletion</h2>
              <p style={{ color: '#6b7280', fontSize: '.9rem' }}>
                Permanently delete <strong>{selIds.size} document(s)</strong> from <strong style={{ fontFamily: 'monospace' }}>{selCollection}</strong>? This cannot be undone.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setClearConfirmDelete(false)} disabled={clearDeleting}>Cancel</button>
              <button type="button" className="admin-btn" onClick={handleClearDelete} disabled={clearDeleting}
                style={{ background: '#dc2626', color: '#fff', border: 'none' }}>
                {clearDeleting ? 'Deleting...' : 'Yes, Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password confirmation modal */}
      {revealTarget && (
        <div className="modal-overlay" onClick={() => { setRevealTarget(null); setConfirmPassword(''); setConfirmError('') }}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <button className="modal-close" onClick={() => { setRevealTarget(null); setConfirmPassword(''); setConfirmError('') }}>&times;</button>
            <div className="modal-header">
              <h2>Confirm Password</h2>
              <p>Enter your admin password to reveal this secret.</p>
            </div>
            {confirmError && <div className="admin-error-message" style={{ margin: '12px 0' }}>{confirmError}</div>}
            <input
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="Your admin password"
              autoFocus
              onKeyDown={e => e.key === 'Enter' && handleReveal()}
              style={{ width: '100%', padding: '12px 16px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: '1rem', marginTop: 8, boxSizing: 'border-box' }}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => { setRevealTarget(null); setConfirmPassword(''); setConfirmError('') }}>Cancel</button>
              <button type="button" className="admin-btn admin-btn-primary" onClick={handleReveal} disabled={confirming || !confirmPassword}>
                {confirming ? 'Verifying...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default SettingsPage