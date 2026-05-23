import { useState, useEffect, useMemo, Fragment } from 'react'
import {
  getAllCustomers, getAllUsers, getAllOrganizations, getEmployeesByOrg, getAllDrivers,
  saveSmsHistory, getSmsHistory, deleteSmsHistory,
  type CustomerData, type SystemUser, type OrganizationData, type EmployeeData, type DriverData,
  type SmsHistoryData
} from '../../services/firestore'
import { sendHubtelSMS } from '../../services/hubtel'
import { auth } from '../../firebase'

type Recipient = {
  id: string
  name: string
  phone: string
  group: string
  label: string
}

const GROUPS = [
  { key: 'staff', label: 'System Admins' },
  { key: 'customers', label: 'Booking Customers' },
  { key: 'orgs', label: 'Organization Customers' },
  { key: 'drivers', label: 'Drivers' },
]

function SmsMessagingPage() {
  const [staff, setStaff] = useState<SystemUser[]>([])
  const [customers, setCustomers] = useState<CustomerData[]>([])
  const [orgs, setOrgs] = useState<(OrganizationData & { id: string })[]>([])
  const [orgEmployees, setOrgEmployees] = useState<Record<string, (EmployeeData & { id: string })[]>>({})
  const [drivers, setDrivers] = useState<(DriverData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedOrgs, setExpandedOrgs] = useState<Set<string>>(new Set())

  const [activeTab, setActiveTab] = useState<'send' | 'history'>('send')
  const [activeGroup, setActiveGroup] = useState('staff')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState('')

  // History state
  const [history, setHistory] = useState<(SmsHistoryData & { id: string })[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [selectedHistory, setSelectedHistory] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    (async () => {
      try {
        const [s, c, o, d] = await Promise.all([
          getAllUsers(),
          getAllCustomers(),
          getAllOrganizations(),
          getAllDrivers(),
        ])
        setStaff(s.filter(u => u.role === 'super_admin'))
        setCustomers(c)
        setOrgs(o)
        setDrivers(d)
      } catch {} finally {
        setLoading(false)
      }
    })()
  }, [])

  const fetchHistory = async () => {
    setHistoryLoading(true)
    try {
      const data = await getSmsHistory()
      setHistory(data)
    } catch {} finally {
      setHistoryLoading(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'history') fetchHistory()
  }, [activeTab])

  const loadOrgEmployees = async (orgId: string) => {
    if (orgEmployees[orgId]) return
    try {
      const emps = await getEmployeesByOrg(orgId)
      setOrgEmployees(prev => ({ ...prev, [orgId]: emps }))
    } catch {}
  }

  const toggleOrg = (orgId: string) => {
    const next = new Set(expandedOrgs)
    if (next.has(orgId)) next.delete(orgId)
    else { next.add(orgId); loadOrgEmployees(orgId) }
    setExpandedOrgs(next)
  }

  const allRecipients: Recipient[] = useMemo(() => {
    const list: Recipient[] = []
    for (const u of staff) {
      if (u.phone) list.push({ id: `staff_${u.uid}`, name: u.displayName || u.email, phone: u.phone, group: 'staff', label: 'Super Admin' })
    }
    for (const c of customers) {
      list.push({ id: `cust_${c.id}`, name: c.name, phone: c.phone, group: 'customers', label: 'Customer' })
    }
    for (const o of orgs) {
      list.push({ id: `org_${o.id}`, name: o.name, phone: o.contactPhone, group: 'orgs', label: 'Org Admin' })
    }
    for (const d of drivers) {
      list.push({ id: `drv_${d.id}`, name: d.fullName, phone: d.phone, group: 'drivers', label: 'Driver' })
    }
    return list
  }, [staff, customers, orgs, drivers])

  const filtered = useMemo(() => {
    let pool: Recipient[] = []
    if (activeGroup === 'staff') pool = allRecipients.filter(r => r.group === 'staff')
    else if (activeGroup === 'customers') pool = allRecipients.filter(r => r.group === 'customers')
    else if (activeGroup === 'orgs') pool = allRecipients.filter(r => r.group === 'orgs')
    else if (activeGroup === 'drivers') pool = allRecipients.filter(r => r.group === 'drivers')
    if (!search) return pool
    const q = search.toLowerCase()
    return pool.filter(r => r.name.toLowerCase().includes(q) || r.phone.includes(q))
  }, [activeGroup, search, allRecipients])

  const toggleAll = () => {
    if (selected.size === filtered.length) setSelected(new Set())
    else setSelected(new Set(filtered.map(r => r.id)))
  }

  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  const handleSend = async () => {
    if (!message.trim()) return
    const recipients = allRecipients.filter(r => selected.has(r.id))
    if (recipients.length === 0) return
    setSending(true)
    setResult('')
    let sent = 0
    let failed = 0
    for (const r of recipients) {
      try {
        await sendHubtelSMS({ to: r.phone, message: message.trim() })
        sent++
      } catch (e) {
        console.error('SMS send failed for', r.phone, e)
        failed++
      }
    }
    setResult(`Sent to ${sent}/${recipients.length} recipient${failed ? `. ${failed} failed.` : '.'}`)

    if (sent > 0) {
      const groups = [...new Set(recipients.map(r => r.group))]
      try {
        await saveSmsHistory({
          message: message.trim(),
          recipientCount: sent,
          groups,
          sentBy: auth.currentUser?.email || 'unknown',
        })
      } catch (e) { console.error('saveSmsHistory failed', e) }
    }

    if (failed === 0) {
      setMessage('')
      setSelected(new Set())
    }
    setSending(false)
  }

  // History handlers
  const toggleAllHistory = () => {
    if (selectedHistory.size === history.length) setSelectedHistory(new Set())
    else setSelectedHistory(new Set(history.map(h => h.id!)))
  }

  const toggleHistory = (id: string) => {
    const next = new Set(selectedHistory)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedHistory(next)
  }

  const handleDeleteHistory = async () => {
    if (selectedHistory.size === 0) return
    if (!confirm(`Delete ${selectedHistory.size} SMS record${selectedHistory.size > 1 ? 's' : ''}?`)) return
    setDeleting(true)
    try {
      for (const id of selectedHistory) {
        await deleteSmsHistory(id)
      }
      setHistory(prev => prev.filter(h => !selectedHistory.has(h.id!)))
      setSelectedHistory(new Set())
    } catch {} finally {
      setDeleting(false)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h2 className="admin-page-title">SMS Messaging</h2>
          <p className="admin-page-desc">Send bulk SMS to staff, customers, organizations, or drivers.</p>
        </div>
      </div>

      <div className="admin-filter-group" style={{ marginBottom: 16 }}>
        <button className={`admin-filter-btn ${activeTab === 'send' ? 'active' : ''}`} onClick={() => setActiveTab('send')}>
          Send SMS
        </button>
        <button className={`admin-filter-btn ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>
          History <span className="admin-filter-count">{history.length}</span>
        </button>
      </div>

      {activeTab === 'send' ? (
        <>
          {result && (
            <div style={{
              padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: '.9rem',
              background: result.includes('failed') ? '#fee2e2' : '#d1fae5',
              color: result.includes('failed') ? '#991b1b' : '#065f46',
              border: `1px solid ${result.includes('failed') ? '#fecaca' : '#a7f3d0'}`,
            }}>
              {result}
            </div>
          )}

          <div className="admin-card" style={{ padding: 20 }}>
            <div className="admin-filter-group" style={{ marginBottom: 16 }}>
              {GROUPS.map(g => {
                const count = allRecipients.filter(r => r.group === g.key).length
                return (
                  <button key={g.key} className={`admin-filter-btn ${activeGroup === g.key ? 'active' : ''}`}
                    onClick={() => { setActiveGroup(g.key); setSearch(''); setSelected(new Set()) }}>
                    {g.label} <span className="admin-filter-count">{count}</span>
                  </button>
                )
              })}
            </div>

            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
              <input type="text" placeholder={`Search ${GROUPS.find(g => g.key === activeGroup)?.label.toLowerCase()}...`}
                value={search} onChange={e => setSearch(e.target.value)}
                style={{ flex: 1, padding: '10px 14px', border: '1.5px solid #e2e6ea', borderRadius: 8, fontSize: '.875rem' }} />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 600, color: '#3a4758', marginBottom: 6 }}>Message</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <textarea placeholder="Type your SMS message here..." value={message}
                  onChange={e => setMessage(e.target.value)} maxLength={480} rows={3}
                  style={{ flex: 1, padding: '12px 16px', border: '1.5px solid #e2e6ea', borderRadius: 8, fontSize: '.875rem', resize: 'vertical', boxSizing: 'border-box' }} />
                <button className="admin-btn admin-btn-primary" onClick={handleSend}
                  disabled={sending || selected.size === 0 || !message.trim()}
                  style={{ alignSelf: 'flex-end', height: 48, whiteSpace: 'nowrap' }}>
                  {sending ? 'Sending...' : `Send (${selected.size})`}
                </button>
              </div>
              <div style={{ fontSize: '.75rem', color: '#9ca3af', textAlign: 'right', marginTop: 4 }}>{message.length}/480</div>
            </div>

            {loading ? (
              <div className="admin-loading" style={{ padding: '2rem' }}>Loading...</div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th style={{ width: 40 }}>
                        <input type="checkbox" checked={filtered.length > 0 && selected.size === filtered.length} onChange={toggleAll} />
                      </th>
                      <th>Name</th>
                      <th>Phone</th>
                      <th>Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeGroup === 'orgs' ? (
                      <>
                        {orgs.filter(o => !search || o.name.toLowerCase().includes(search.toLowerCase()) || o.contactPhone.includes(search)).map(o => {
                          const orgRec = allRecipients.find(r => r.id === `org_${o.id}`)
                          const isExpanded = expandedOrgs.has(o.id)
                          const emps = orgEmployees[o.id] || []
                          const allOrgIds = [orgRec?.id, ...emps.map(e => `emp_${e.id}`)].filter((x): x is string => !!x)
                          const allSelected = allOrgIds.length > 0 && allOrgIds.every(id => selected.has(id))
                          const someSelected = allOrgIds.some(id => selected.has(id))

                          return (
                            <Fragment key={o.id}>
                              <tr style={{ cursor: 'pointer', background: someSelected ? 'rgba(0,143,55,.06)' : undefined }}>
                                <td onClick={e => e.stopPropagation()}>
                                  <input type="checkbox"
                                    checked={allSelected}
                                    ref={el => { if (el) el.indeterminate = someSelected && !allSelected }}
                                    onChange={() => {
                                      const next = new Set(selected)
                                      if (allSelected) allOrgIds.forEach(id => next.delete(id))
                                      else allOrgIds.forEach(id => next.add(id))
                                      setSelected(next)
                                    }} />
                                </td>
                                <td>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <button onClick={() => toggleOrg(o.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#6b7280', fontSize: '.75rem' }}>
                                      {isExpanded ? '▼' : '▶'}
                                    </button>
                                    <strong>{o.name}</strong>
                                  </div>
                                </td>
                                <td>{o.contactPhone}</td>
                                <td><span className="admin-status-badge" style={{ background: '#f0fdf4', color: '#166534' }}>Org Admin</span></td>
                              </tr>
                              {isExpanded && emps.map(e => (
                                <tr key={`emp_${e.id}`}
                                  onClick={() => toggle(`emp_${e.id}`)}
                                  style={{ cursor: 'pointer', background: selected.has(`emp_${e.id}`) ? 'rgba(0,143,55,.06)' : undefined }}>
                                  <td onClick={ev => ev.stopPropagation()}>
                                    <input type="checkbox" checked={selected.has(`emp_${e.id}`)} onChange={() => toggle(`emp_${e.id}`)} />
                                  </td>
                                  <td style={{ paddingLeft: 48, fontSize: '.9rem' }}>{e.fullName}</td>
                                  <td>{e.phone}</td>
                                  <td><span className="admin-status-badge" style={{ background: '#f3f4f6', color: '#6b7280', fontSize: '.75rem' }}>Employee</span></td>
                                </tr>
                              ))}
                            </Fragment>
                          )
                        })}
                      </>
                    ) : (
                      filtered.map(r => (
                        <tr key={r.id} onClick={() => toggle(r.id)}
                          style={{ cursor: 'pointer', background: selected.has(r.id) ? 'rgba(0,143,55,.06)' : undefined }}>
                          <td onClick={e => e.stopPropagation()}>
                            <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
                          </td>
                          <td><strong>{r.name}</strong></td>
                          <td>{r.phone}</td>
                          <td>
                            <span className="admin-status-badge" style={{
                              background: r.label === 'Admin' ? '#f0fdf4' : r.label === 'Staff' ? '#fefce8' : r.label === 'Driver' ? '#eff6ff' : '#f3f4f6',
                              color: r.label === 'Admin' ? '#166534' : r.label === 'Staff' ? '#92400e' : r.label === 'Driver' ? '#1e40af' : '#6b7280',
                            }}>{r.label}</span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="admin-card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0 }}>Sent SMS History</h3>
            {selectedHistory.size > 0 && (
              <button className="admin-btn admin-btn-secondary" onClick={handleDeleteHistory}
                disabled={deleting} style={{ color: '#dc2626', borderColor: '#dc2626' }}>
                {deleting ? 'Deleting...' : `Delete (${selectedHistory.size})`}
              </button>
            )}
          </div>

          {historyLoading ? (
            <div className="admin-loading" style={{ padding: '2rem' }}>Loading history...</div>
          ) : history.length === 0 ? (
            <div className="admin-empty-state"><p>No SMS history yet. Send a message to see it here.</p></div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 40 }}>
                      <input type="checkbox"
                        checked={selectedHistory.size === history.length}
                        onChange={toggleAllHistory} />
                    </th>
                    <th>Message</th>
                    <th>Recipients</th>
                    <th>Groups</th>
                    <th>Sent By</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(h => (
                    <tr key={h.id} onClick={() => toggleHistory(h.id!)}
                      style={{ cursor: 'pointer', background: selectedHistory.has(h.id!) ? 'rgba(0,143,55,.06)' : undefined }}>
                      <td onClick={e => e.stopPropagation()}>
                        <input type="checkbox" checked={selectedHistory.has(h.id!)} onChange={() => toggleHistory(h.id!)} />
                      </td>
                      <td style={{ maxWidth: 300 }}>
                        <div style={{
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          fontSize: '.9rem', color: '#1a2332'
                        }}>{h.message}</div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{h.recipientCount}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {h.groups.map(g => (
                            <span key={g} style={{
                              padding: '2px 8px', borderRadius: 4, fontSize: '.75rem', fontWeight: 500,
                              background: '#f3f4f6', color: '#6b7280'
                            }}>{g}</span>
                          ))}
                        </div>
                      </td>
                      <td style={{ fontSize: '.85rem', color: '#6b7280' }}>{h.sentBy}</td>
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
      )}
    </div>
  )
}

export default SmsMessagingPage