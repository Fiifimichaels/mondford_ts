import { useState, useEffect } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  getAdminConversationsByOrg,
  type OrganizationData, type AdminConversationData,
} from '../../services/firestore'
import { auth } from '../../firebase'
import { callCreateAdminConversation } from '../../services/orgService'
import AdminChat from '../../components/AdminChat'

export default function OrgAdminChat() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const [conversations, setConversations] = useState<(AdminConversationData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [activeConv, setActiveConv] = useState<(AdminConversationData & { id: string }) | null>(null)

  const loadConvs = async (selectFirst?: boolean) => {
    if (!org?.id) return
    const convs = await getAdminConversationsByOrg(org.id)
    setConversations(convs)
    if (convs.length > 0 && (!activeId || selectFirst)) {
      setActiveId(convs[0].id!)
      setActiveConv(convs[0])
    }
  }

  useEffect(() => {
    if (!org?.id) { setLoading(false); return }
    loadConvs().catch(() => {}).finally(() => setLoading(false))
  }, [org?.id])

  const selectConversation = (id: string) => {
    setActiveId(id)
    const conv = conversations.find(c => c.id === id)
    if (conv) setActiveConv(conv)
  }

  const startNewConversation = async () => {
    const uid = auth.currentUser?.uid
    if (!org?.id || !uid) { alert('You must be logged in to start a conversation.'); return }
    setCreating(true)
    try {
      await callCreateAdminConversation({ orgId: org.id, orgName: org.name })
      // Reload to pick up the conversation (whether new or existing)
      await loadConvs(true)
    } catch (e: any) {
      const msg = e?.message || e?.details || 'Unknown error'
      alert('Failed to create conversation: ' + msg)
    } finally {
      setCreating(false)
    }
  }

  const otherName = activeConv?.superAdminName || 'Mondford Support'

  if (loading) return <div className="admin-loading-inline" style={{ padding: 40 }}><div className="spinner" /><p>Loading chat...</p></div>

  return (
    <div className="admin-page" style={{ height: 'calc(100vh - 100px)', display: 'flex', flexDirection: 'column' }}>
      <div className="admin-page-header" style={{ flexShrink: 0 }}>
        <div>
          <h2 className="admin-page-title">Support Chat</h2>
          <p className="admin-page-desc">Chat with Mondford Transport administrators for support and service requests.</p>
        </div>
        {conversations.length === 0 && (
          <button className="admin-btn admin-btn-primary" onClick={startNewConversation} disabled={creating}
            style={{ padding: '8px 18px', fontSize: '.85rem', whiteSpace: 'nowrap' }}>
            {creating ? 'Creating...' : '+ Start Chat'}
          </button>
        )}
      </div>
      <div className="org-chat-container" style={{ flex: 1, display: 'flex', gap: 0, background: '#fff', borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,.08)' }}>
        <div className="org-chat-conversations">
          {conversations.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: '#9ca3af', fontSize: '.85rem' }}>
              No conversations yet.<br />Click "Start Chat" to begin.
            </div>
          ) : (
            conversations.map(c => (
              <div key={c.id} onClick={() => selectConversation(c.id!)}
                style={{
                  padding: '14px 16px', cursor: 'pointer', borderBottom: '1px solid #f3f4f6',
                  background: activeId === c.id ? '#f0fdf4' : '#fff',
                  display: 'flex', alignItems: 'center', gap: 12,
                }}>
                <div style={{
                  width: 40, height: 40, borderRadius: '50%', background: '#008f37',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#fff', fontWeight: 700, flexShrink: 0,
                }}>S</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '.85rem', color: '#1a2332' }}>
                    {c.superAdminName || 'Super Admin'}
                  </div>
                  <div style={{
                    fontSize: '.8rem', color: '#6b7280', overflow: 'hidden',
                    textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}                  >{typeof c.lastMessage === 'string' ? c.lastMessage : 'No messages yet'}</div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  {(typeof c.unreadOrg === 'number' ? c.unreadOrg : 0) > 0 && (
                    <span style={{
                      background: '#008f37', color: '#fff', borderRadius: '50%',
                      width: 20, height: 20, display: 'inline-flex', alignItems: 'center',
                      justifyContent: 'center', fontSize: '.7rem', fontWeight: 700,
                    }}>{c.unreadOrg}</span>
                  )}
                  <div style={{ fontSize: '.65rem', color: '#9ca3af', marginTop: 4 }}>
                    {c.lastMessageAt?.toDate().toLocaleDateString()}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          {activeConv ? (
            <AdminChat conversation={activeConv} role="org_admin" otherName={otherName} />
          ) : (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontSize: '.9rem' }}>
              Select a conversation or start a new one
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
