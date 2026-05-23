import { useState, useEffect, useRef } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  getEmployeesByOrg, getOrgPlanLimits, getOrgSmsCount, saveSmsHistory, getSmsHistoryByOrg,
  type OrganizationData, type EmployeeData, type SmsHistoryData,
} from '../../services/firestore'
import { sendHubtelSMS } from '../../services/hubtel'

function OrgSms() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const [employees, setEmployees] = useState<(EmployeeData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState('')
  const [limits, setLimits] = useState<{ smsLimit: number; isFree: boolean } | null>(null)
  const [smsUsed, setSmsUsed] = useState(0)
  const [loadingLimits, setLoadingLimits] = useState(true)
  const [limitExceeded, setLimitExceeded] = useState(false)
  const limitsFetched = useRef(false)

  const [history, setHistory] = useState<(SmsHistoryData & { id: string })[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)

  const now = new Date()
  const monthPrefix = now.toISOString().slice(0, 7)

  useEffect(() => {
    if (!org?.id) {
      setLoading(false)
      return
    }
    getEmployeesByOrg(org.id).then(data => {
      setEmployees(data)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [org?.id])

  useEffect(() => {
    if (!org?.id || limitsFetched.current) {
      if (!org?.id) setLoadingLimits(false)
      return
    }
    limitsFetched.current = true
    setLoadingLimits(true)
    Promise.all([
      getOrgPlanLimits(org.id),
      getOrgSmsCount(org.id, monthPrefix),
    ]).then(([l, count]) => {
      setLimits(l)
      setSmsUsed(count)
      setLimitExceeded(l.smsLimit > 0 && count >= l.smsLimit)
    }).catch(e => console.error('Failed to load SMS limits', e)).finally(() => setLoadingLimits(false))
  }, [org?.id, monthPrefix])

  useEffect(() => {
    if (!org?.id) return
    setHistoryLoading(true)
    getSmsHistoryByOrg(org.id, monthPrefix).then(data => {
      setHistory(data)
    }).catch(e => console.error('Failed to load SMS history', e)).finally(() => setHistoryLoading(false))
  }, [org?.id, monthPrefix])

  const remaining = limits && limits.smsLimit > 0 ? Math.max(0, limits.smsLimit - smsUsed) : null

  const filtered = search
    ? employees.filter(e =>
        e.fullName.toLowerCase().includes(search.toLowerCase()) ||
        e.phone.includes(search) ||
        (e.employeeId && e.employeeId.toLowerCase().includes(search.toLowerCase()))
      )
    : employees

  const toggleAll = () => {
    if (selected.size === filtered.length) setSelected(new Set())
    else setSelected(new Set(filtered.map(e => e.id!)))
  }

  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  const compileMessage = () => {
    return message.replace(/\{orgCode\}/g, org?.uniqueId || 'YOUR-ORG-CODE')
  }

  const handleSend = async () => {
    const finalMsg = compileMessage().trim()
    if (!finalMsg || !org?.id) return
    const phones = employees.filter(e => selected.has(e.id!)).map(e => e.phone).filter(Boolean)
    if (phones.length === 0) return

    if (limits && limits.smsLimit > 0 && smsUsed + phones.length > limits.smsLimit) {
      const allowed = limits.smsLimit - smsUsed
      if (allowed <= 0) {
        setResult(`SMS limit reached (${limits.smsLimit}/${limits.smsLimit}). Upgrade your plan to send more.`)
        return
      }
      if (!window.confirm(`You have ${smsUsed}/${limits.smsLimit} SMS used this month. Sending to ${phones.length} recipients will exceed your limit. Only ${allowed} will be sent. Continue?`)) return
    }

    setSending(true)
    setResult('')
    let sent = 0
    let failed = 0
    const limit = limits && limits.smsLimit > 0 ? Math.min(phones.length, limits.smsLimit - smsUsed) : phones.length
    const toSend = phones.slice(0, limit)

    for (const phone of toSend) {
      try {
        await sendHubtelSMS({ to: phone, message: finalMsg })
        sent++
      } catch {
        failed++
      }
    }

    await saveSmsHistory({
      message: finalMsg,
      recipientCount: sent,
      groups: ['org_employees'],
      sentBy: org.uniqueId || org.id,
      orgId: org.id,
    })

    setSmsUsed(prev => prev + sent)
    const exceeded = limit - toSend.length > 0
    setResult(`Sent to ${sent}/${phones.length} employee${failed ? `. ${failed} failed.` : '.'}${exceeded ? ' SMS limit reached, remaining not sent.' : ''}${sent > 0 ? ' History saved.' : ''}`)
    setSelected(new Set())
    setMessage('')
    setSending(false)
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h2 className="admin-page-title">SMS Messaging</h2>
          <p className="admin-page-desc">Send bulk SMS to your employees with their organization code.</p>
        </div>
        <div className="admin-page-actions" style={{ flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
          {!loadingLimits && limits && (
            <span style={{ fontSize: '.8rem', color: limitExceeded ? '#dc2626' : '#6b7280', fontWeight: 500 }}>
              {limits.smsLimit > 0
                ? `SMS used: ${smsUsed}/${limits.smsLimit} this month${remaining !== null ? ` (${remaining} remaining)` : ''}`
                : 'Unlimited SMS'}
              {limits.isFree && <span style={{ marginLeft: 6, padding: '2px 8px', background: '#fef3c7', borderRadius: 4, color: '#92400e', fontSize: '.75rem' }}>Free Plan (limit: 2)</span>}
            </span>
          )}
          <button
            className="admin-btn admin-btn-primary"
            onClick={handleSend}
            disabled={sending || selected.size === 0 || !compileMessage().trim() || limitExceeded}
            title={limitExceeded ? 'SMS limit reached for this month' : ''}
          >
            {sending ? 'Sending...' : `Send SMS (${selected.size})`}
          </button>
        </div>
      </div>

      {result && (
        <div style={{
          padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: '.9rem',
          background: result.includes('failed') || result.includes('limit') ? '#fee2e2' : '#d1fae5',
          color: result.includes('failed') || result.includes('limit') ? '#991b1b' : '#065f46',
          border: `1px solid ${result.includes('failed') || result.includes('limit') ? '#fecaca' : '#a7f3d0'}`,
        }}>
          {result}
        </div>
      )}

      {limitExceeded && (
        <div style={{
          padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: '.9rem',
          background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a',
        }}>
          You have reached your monthly SMS limit ({limits?.smsLimit}). Upgrade your subscription plan to send more messages.
        </div>
      )}

      <div className="admin-card" style={{ padding: 20 }}>
        {loading ? (
          <div className="admin-loading-inline"><div className="spinner" /><p>Loading employees...</p></div>
        ) : employees.length === 0 ? (
          <div className="admin-empty-state"><p>No employees yet. Add employees to send SMS.</p></div>
        ) : (
          <>
            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
              <input
                type="text"
                placeholder="Search by name, phone, or ID..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ flex: 1, padding: '10px 14px', border: '1.5px solid #e2e6ea', borderRadius: 8, fontSize: '.875rem' }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 600, color: '#3a4758', marginBottom: 6 }}>
                Message <span style={{ fontWeight: 400, color: '#9ca3af' }}>(use {'{orgCode}'} to insert your organization code)</span>
              </label>
              <textarea
                placeholder={`e.g. Welcome! Your org code is: {orgCode}`}
                value={message}
                onChange={e => setMessage(e.target.value)}
                maxLength={480}
                rows={3}
                style={{ width: '100%', padding: '12px 16px', border: '1.5px solid #e2e6ea', borderRadius: 8, fontSize: '.875rem', resize: 'vertical', boxSizing: 'border-box' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                <span style={{ fontSize: '.75rem', color: '#008f37' }}>
                  {compileMessage() !== message && `Preview: ${compileMessage()}`}
                </span>
                <span style={{ fontSize: '.75rem', color: '#9ca3af' }}>{message.length}/480</span>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 40 }}>
                      <input type="checkbox" checked={filtered.length > 0 && selected.size === filtered.length} onChange={toggleAll} />
                    </th>
                    <th>Name</th>
                    <th>Employee ID</th>
                    <th>Phone</th>
                    <th>Department</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(e => (
                    <tr key={e.id} onClick={() => toggle(e.id!)} style={{ cursor: 'pointer', background: selected.has(e.id!) ? 'rgba(0,143,55,.06)' : undefined }}>
                      <td onClick={e => e.stopPropagation()}>
                        <input type="checkbox" checked={selected.has(e.id!)} onChange={() => toggle(e.id!)} />
                      </td>
                      <td><strong>{e.fullName}</strong></td>
                      <td style={{ fontSize: '.85rem', color: '#6b7280' }}>{e.employeeId}</td>
                      <td>{e.phone}</td>
                      <td style={{ fontSize: '.85rem', color: '#6b7280' }}>{e.departmentId || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="admin-card" style={{ padding: 20, marginTop: 24 }}>
        <h3 style={{ margin: '0 0 16px' }}>SMS History (This Month)</h3>
        {historyLoading ? (
          <div className="admin-loading-inline"><div className="spinner" /><p>Loading history...</p></div>
        ) : history.length === 0 ? (
          <div className="admin-empty-state"><p>No SMS history this month.</p></div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Message</th>
                  <th>Recipients</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {history.map(h => (
                  <tr key={h.id}>
                    <td style={{ maxWidth: 300 }}>
                      <div style={{
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        fontSize: '.9rem', color: '#1a2332'
                      }}>{h.message}</div>
                    </td>
                    <td style={{ fontWeight: 600 }}>{h.recipientCount}</td>
                    <td style={{ fontSize: '.85rem', color: '#6b7280', whiteSpace: 'nowrap' }}>
                      {h.sentAt?.toDate().toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default OrgSms