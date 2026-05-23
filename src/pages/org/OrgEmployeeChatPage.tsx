import { useState, useEffect } from 'react'
import { useOutletContext } from 'react-router-dom'
import { auth } from '../../firebase'
import {
  getEmployeesByOrg, getEmployeeConversationsByOrg,
  createEmployeeConversation, sendEmployeeChatMessage,
  type OrganizationData, type EmployeeData,
  type EmployeeConversationData,
} from '../../services/firestore'
import { Timestamp } from 'firebase/firestore'
import EmployeeChat from '../../components/EmployeeChat'

type View = 'list' | 'chat' | 'broadcast'

export default function OrgEmployeeChatPage() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const user = auth.currentUser
  const [conversations, setConversations] = useState<(EmployeeConversationData & { id: string })[]>([])
  const [employees, setEmployees] = useState<(EmployeeData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState<View>('list')
  const [selectedConv, setSelectedConv] = useState<(EmployeeConversationData & { id: string }) | null>(null)
  const [search, setSearch] = useState('')
  const [broadcastText, setBroadcastText] = useState('')
  const [sendingBroadcast, setSendingBroadcast] = useState(false)

  useEffect(() => {
    if (!org?.id || !user) { setLoading(false); return }
    (async () => {
      try {
        const [convs, emps] = await Promise.all([
          getEmployeeConversationsByOrg(org.id),
          getEmployeesByOrg(org.id),
        ])
        setConversations(convs)
        setEmployees(emps)
      } catch (e) { console.error(e) } finally { setLoading(false) }
    })()
  }, [org?.id, user])

  const startConversation = async (emp: EmployeeData & { id: string }) => {
    if (!user) return
    const ref = await createEmployeeConversation({
      orgId: org!.id,
      participantIds: [user.uid, emp.id!],
      participantNames: { [user.uid]: user.email?.split('@')[0] || 'Admin', [emp.id!]: emp.fullName },
      participantEmails: { [user.uid]: user.email || '', [emp.id!]: emp.email },
      participantRoles: { [user.uid]: 'org_admin', [emp.id!]: 'employee' },
      type: 'admin',
    })
    const newConv: EmployeeConversationData & { id: string } = {
      id: ref.id, orgId: org!.id,
      participantIds: [user.uid, emp.id!],
      participantNames: { [user.uid]: user.email?.split('@')[0] || 'Admin', [emp.id!]: emp.fullName },
      participantEmails: { [user.uid]: user.email || '', [emp.id!]: emp.email },
      participantRoles: { [user.uid]: 'org_admin', [emp.id!]: 'employee' },
      type: 'admin',
      lastMessage: '', lastMessageAt: Timestamp.now(), lastMessageBy: '',
      unreadCounts: {}, createdAt: Timestamp.now(),
    }
    setConversations(prev => [newConv, ...prev])
    setSelectedConv(newConv)
    setView('chat')
  }

  const getOtherName = (conv: EmployeeConversationData) => {
    if (!user) return ''
    const otherId = conv.participantIds.find(id => id !== user.uid)
    return otherId ? conv.participantNames[otherId] || 'Employee' : 'Employee'
  }

  const handleBroadcast = async () => {
    if (!broadcastText.trim() || !user || employees.length === 0) return
    setSendingBroadcast(true)
    try {
      const name = user.email?.split('@')[0] || 'Admin'
      const convPromises = employees.map(async (emp) => {
        const ref = await createEmployeeConversation({
          orgId: org!.id,
          participantIds: [user.uid, emp.id!],
          participantNames: { [user.uid]: name, [emp.id!]: emp.fullName },
          participantEmails: { [user.uid]: user.email || '', [emp.id!]: emp.email },
          participantRoles: { [user.uid]: 'org_admin', [emp.id!]: 'employee' },
          type: 'broadcast',
        })
        await sendEmployeeChatMessage({
          conversationId: ref.id,
          senderId: user.uid,
          senderName: name,
          senderRole: 'org_admin',
          text: broadcastText.trim(),
          edited: false, editedAt: null, deletedAt: null,
          reactions: {}, readBy: [user.email || ''],
        })
      })
      await Promise.all(convPromises)
      setBroadcastText('')
      setView('list')
      const convs = await getEmployeeConversationsByOrg(org!.id)
      setConversations(convs)
    } catch (e) { console.error(e) } finally { setSendingBroadcast(false) }
  }

  const searchActive = search.trim().length > 0
  const q = search.toLowerCase().trim()

  // Employees matching search (always shown when searching)
  const matchingEmps = q
    ? employees.filter(e =>
        e.fullName.toLowerCase().includes(q) || e.email.toLowerCase().includes(q)
      )
    : []

  // Conversations matching search (always shown, filtered when searching)
  const visibleConvs = q
    ? conversations.filter(c => {
        const otherId = c.participantIds.find(id => id !== user?.uid)
        const name = otherId ? c.participantNames[otherId] || '' : ''
        return name.toLowerCase().includes(q)
      })
    : conversations

  // Employees without conversations — only shown when NOT searching
  const newEmps = !searchActive
    ? employees.filter(e => !conversations.some(c => c.participantIds.includes(e.id!)))
    : []

  // Map employee -> existing conversation (for search results)
  const empConvMap = new Map<string, EmployeeConversationData & { id: string }>()
  for (const conv of conversations) {
    for (const pid of conv.participantIds) {
      if (pid !== user?.uid) {
        empConvMap.set(pid, conv)
      }
    }
  }

  if (loading) return <div className="admin-loading-inline" style={{ padding: 40 }}><div className="spinner" /><p>Loading conversations...</p></div>

  return (
    <div className="admin-page" style={{ height: 'calc(100vh - 100px)', display: 'flex', flexDirection: 'column' }}>
      <div className="admin-page-header" style={{ flexShrink: 0 }}>
        <div>
          <h2 className="admin-page-title">Employee Chat</h2>
          <p className="admin-page-desc">Chat with employees or send broadcast messages.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="admin-btn admin-btn-secondary" onClick={() => { setView('list'); setSelectedConv(null) }}
            style={{ padding: '8px 16px', fontSize: '.85rem', display: view !== 'list' ? 'inline-flex' : 'none' }}>
            ← Back
          </button>
          <button className="admin-btn admin-btn-primary" onClick={() => setView('broadcast')}
            style={{ padding: '8px 16px', fontSize: '.85rem', display: view === 'list' ? 'inline-flex' : 'none' }}>
            Broadcast
          </button>
        </div>
      </div>

      <div className="emp-chat-container" style={{ flex: 1, background: '#fff', borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,.08)', display: 'flex' }}>
        {view === 'list' && (
          <div style={{ display: 'flex', width: '100%' }}>
            <div style={{ width: '100%', maxWidth: 360, borderRight: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ padding: 12, borderBottom: '1px solid #e5e7eb' }}>
                <input
                  placeholder="Search employees..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  style={{
                    width: '100%', padding: '8px 12px', border: '1px solid #e5e7eb', borderRadius: 8,
                    fontSize: '.85rem', outline: 'none', boxSizing: 'border-box',
                  }}
                />
              </div>
              <div style={{ flex: 1, overflowY: 'auto' }}>
                {/* Search results: all matching employees */}
                {searchActive && matchingEmps.map(emp => {
                  const existingConv = empConvMap.get(emp.id!)
                  return (
                    <div key={emp.id} onClick={() => existingConv ? (setSelectedConv(existingConv), setView('chat')) : startConversation(emp)}
                      style={{ padding: '12px 16px', cursor: 'pointer', borderBottom: '1px solid #f1f3f5', display: 'flex', alignItems: 'center', gap: 12 }}
                      onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={e => (e.currentTarget.style.background = '')}>
                      <div style={{
                        width: 36, height: 36, borderRadius: '50%',
                        background: existingConv ? '#008f37' : '#e5e7eb',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '.85rem', fontWeight: 600,
                        color: existingConv ? '#fff' : '#6b7280', flexShrink: 0,
                      }}>
                        {emp.fullName.charAt(0).toUpperCase()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '.85rem', color: '#1a2332' }}>{emp.fullName}</div>
                        <div style={{ fontSize: '.75rem', color: '#9ca3af' }}>{emp.email}</div>
                      </div>
                      <span style={{
                        fontSize: '.7rem', fontWeight: 600,
                        color: existingConv ? '#1e40af' : '#008f37',
                        background: existingConv ? '#dbeafe' : '#d1fae5',
                        padding: '2px 8px', borderRadius: 10, whiteSpace: 'nowrap',
                      }}>{existingConv ? 'Open' : 'New'}</span>
                    </div>
                  )
                })}

                {/* Existing conversations (when not searching) */}
                {!searchActive && visibleConvs.map(conv => {
                  const otherName = getOtherName(conv)
                  const unread = (conv.unreadCounts?.[user?.uid || ''] || 0) as number
                  return (
                    <div key={conv.id} onClick={() => { setSelectedConv(conv); setView('chat') }}
                      style={{ padding: '12px 16px', cursor: 'pointer', borderBottom: '1px solid #f1f3f5', display: 'flex', alignItems: 'center', gap: 12, background: unread > 0 ? '#f0fdf4' : '' }}
                      onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={e => (e.currentTarget.style.background = unread > 0 ? '#f0fdf4' : '')}>
                      <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#008f37', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.85rem', fontWeight: 600, color: '#fff', flexShrink: 0 }}>
                        {otherName.charAt(0).toUpperCase()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: unread > 0 ? 700 : 500, fontSize: '.85rem', color: '#1a2332' }}>{otherName}</div>
                        <div style={{ fontSize: '.75rem', color: '#9ca3af', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {conv.lastMessage || 'No messages yet'}
                        </div>
                      </div>
                      {unread > 0 && (
                        <span style={{ fontSize: '.7rem', fontWeight: 700, color: '#fff', background: '#ef4444', padding: '2px 7px', borderRadius: 10 }}>{unread}</span>
                      )}
                    </div>
                  )
                })}

                {/* New employees (no existing conversation) — only when not searching */}
                {!searchActive && newEmps.map(emp => (
                  <div key={emp.id} onClick={() => startConversation(emp)}
                    style={{ padding: '12px 16px', cursor: 'pointer', borderBottom: '1px solid #f1f3f5', display: 'flex', alignItems: 'center', gap: 12 }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                    onMouseLeave={e => (e.currentTarget.style.background = '')}>
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.85rem', fontWeight: 600, color: '#6b7280', flexShrink: 0 }}>
                      {emp.fullName.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '.85rem', color: '#1a2332' }}>{emp.fullName}</div>
                      <div style={{ fontSize: '.75rem', color: '#9ca3af' }}>{emp.email}</div>
                    </div>
                    <span style={{ fontSize: '.7rem', color: '#008f37', fontWeight: 600, background: '#d1fae5', padding: '2px 8px', borderRadius: 10 }}>New</span>
                  </div>
                ))}

                {/* Empty state */}
                {!searchActive && visibleConvs.length === 0 && newEmps.length === 0 && (
                  <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af', fontSize: '.85rem' }}>
                    No employees found in this organization.
                  </div>
                )}
                {searchActive && matchingEmps.length === 0 && (
                  <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af', fontSize: '.85rem' }}>
                    No employees matching "{search}"
                  </div>
                )}
              </div>
            </div>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af' }}>
              Select a conversation to start chatting
            </div>
          </div>
        )}

        {view === 'chat' && selectedConv && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <EmployeeChat
              conversation={selectedConv}
              role="org_admin"
              otherName={getOtherName(selectedConv)}
              onBack={() => { setView('list'); setSelectedConv(null) }}
            />
          </div>
        )}

        {view === 'broadcast' && (
          <div style={{ flex: 1, padding: 24 }}>
            <h3 style={{ fontSize: '1.05rem', margin: '0 0 8px' }}>Broadcast Message</h3>
            <p style={{ fontSize: '.85rem', color: '#6b7280', marginBottom: 16 }}>
              This will send a message to <strong>{employees.length} employee{employees.length !== 1 ? 's' : ''}</strong> in your organization.
            </p>
            <textarea
              value={broadcastText}
              onChange={e => setBroadcastText(e.target.value)}
              placeholder="Type your broadcast message..."
              rows={5}
              style={{
                width: '100%', padding: '12px 16px', border: '1.5px solid #e5e7eb', borderRadius: 12,
                fontSize: '.9rem', outline: 'none', resize: 'vertical', fontFamily: 'inherit',
                boxSizing: 'border-box', maxWidth: 600,
              }}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button onClick={handleBroadcast} disabled={sendingBroadcast || !broadcastText.trim()}
                className="admin-btn admin-btn-primary" style={{ padding: '10px 24px' }}>
                {sendingBroadcast ? 'Sending...' : 'Send Broadcast'}
              </button>
              <button onClick={() => setView('list')} className="admin-btn admin-btn-secondary" style={{ padding: '10px 24px' }}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
