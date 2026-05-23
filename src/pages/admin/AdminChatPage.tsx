import { useState, useEffect, useRef, useCallback } from 'react'
import { getAllAdminConversations, getAdminConversationById, resetAdminConversationUnread, type AdminConversationData } from '../../services/firestore'
import { db } from '../../firebase'
import { collection, query, where, getDocs, writeBatch, doc, deleteDoc } from 'firebase/firestore'
import AdminChat from '../../components/AdminChat'

export default function AdminChatPage() {
  const [conversations, setConversations] = useState<(AdminConversationData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [active, setActive] = useState<string | null>(null)
  const [activeConv, setActiveConv] = useState<(AdminConversationData & { id: string }) | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; convId: string } | null>(null)
  const ctxRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getAllAdminConversations()
      setConversations(data)
      if (data.length > 0 && !active) {
        setActive(data[0].id!)
        setActiveConv(data[0])
      }
    } catch (e) { console.error('Failed to load admin conversations', e) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [])

  const selectConversation = async (id: string) => {
    setActive(id)
    const conv = conversations.find(c => c.id === id) || await getAdminConversationById(id)
    if (conv) {
      setActiveConv(conv)
      if (conv.unreadSuper > 0) {
        resetAdminConversationUnread(conv.id, 'unreadSuper').catch(() => {})
        setConversations(prev => prev.map(c => c.id === id ? { ...c, unreadSuper: 0 } : c))
      }
    }
  }

  const handleCtx = (e: React.MouseEvent, id: string) => {
    e.preventDefault()
    e.stopPropagation()
    setCtxMenu({ x: e.clientX, y: e.clientY, convId: id })
  }

  useEffect(() => {
    if (!ctxMenu) return
    const close = () => setCtxMenu(null)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [ctxMenu])

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
    setCtxMenu(null)
  }

  const deleteConversations = async (ids: string[]) => {
    if (!confirm(`Delete ${ids.length} conversation${ids.length > 1 ? 's' : ''} and all messages? This cannot be undone.`)) return
    for (const convId of ids) {
      try {
        try {
          const msgsSnap = await getDocs(query(collection(db, 'admin_chat_messages'), where('conversationId', '==', convId)))
          if (msgsSnap.size > 0) {
            const batch = writeBatch(db)
            msgsSnap.docs.forEach(m => batch.delete(m.ref))
            batch.delete(doc(db, 'admin_conversations', convId))
            await batch.commit()
          } else {
            await deleteDoc(doc(db, 'admin_conversations', convId))
          }
        } catch {
          await deleteDoc(doc(db, 'admin_conversations', convId))
        }
      } catch (e) { console.error('Failed to delete conversation', convId, e) }
    }
    setConversations(prev => prev.filter(c => !ids.includes(c.id!)))
    setSelectedIds(new Set())
    if (active && ids.includes(active)) {
      setActive(null)
      setActiveConv(null)
    }
    setCtxMenu(null)
  }

  const deleting = selectedIds.size > 0

  return (
    <div className="admin-page" style={{ height: 'calc(100vh - 100px)', display: 'flex', flexDirection: 'column' }}>
      <div className="admin-page-header" style={{ flexShrink: 0 }}>
        <div>
          <h2 className="admin-page-title">Organization Chats</h2>
          <p className="admin-page-desc">Chat with organization admins to coordinate services.</p>
        </div>
        {deleting && (
          <button onClick={() => deleteConversations([...selectedIds])}
            className="admin-btn admin-btn-danger"
            style={{ padding: '8px 18px', fontSize: '.85rem', whiteSpace: 'nowrap' }}>
            Delete ({selectedIds.size})
          </button>
        )}
      </div>
      <div style={{ flex: 1, display: 'flex', gap: 0, background: '#fff', borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,.08)' }}>
        <div style={{ width: 320, borderRight: '1px solid #e5e7eb', flexShrink: 0, overflowY: 'auto', position: 'relative' }}>
          {loading ? (
            <div className="admin-loading-inline" style={{ padding: 20 }}>Loading...</div>
          ) : conversations.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: '#9ca3af', fontSize: '.85rem' }}>
              No conversations yet.<br />Orgs will appear here when they message you.
            </div>
          ) : (
            conversations.map(c => {
              const selected = selectedIds.has(c.id!)
              return (
                <div key={c.id} onClick={() => { if (!selectedIds.size) selectConversation(c.id!); else toggleSelect(c.id!) }}
                  onContextMenu={e => handleCtx(e, c.id!)}
                  style={{
                    padding: '14px 16px', cursor: 'pointer', borderBottom: '1px solid #f3f4f6',
                    background: selected ? '#fef3c7' : active === c.id ? '#f0fdf4' : '#fff',
                    display: 'flex', alignItems: 'center', gap: 12, userSelect: 'none',
                    transition: 'background .15s',
                  }}
                  onMouseEnter={e => { if (!selected && active !== c.id) e.currentTarget.style.background = '#f8fafc' }}
                  onMouseLeave={e => { if (!selected && active !== c.id) e.currentTarget.style.background = '#fff' }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: '50%', background: '#008f37',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#fff', fontWeight: 700, flexShrink: 0, position: 'relative',
                  }}>
                    {selected ? (
                      <span style={{ fontSize: '1rem' }}>✓</span>
                    ) : (
                      typeof c.orgName === 'string' ? c.orgName.charAt(0) : '?'
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '.85rem', color: '#1a2332' }}>{typeof c.orgName === 'string' ? c.orgName : 'Unknown'}</div>
                    <div style={{
                      fontSize: '.8rem', color: '#6b7280', overflow: 'hidden',
                      textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>{typeof c.lastMessage === 'string' ? c.lastMessage : 'No messages yet'}</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    {typeof c.unreadSuper === 'number' && c.unreadSuper > 0 && (
                      <span style={{
                        background: '#008f37', color: '#fff', borderRadius: '50%',
                        width: 20, height: 20, display: 'inline-flex', alignItems: 'center',
                        justifyContent: 'center', fontSize: '.7rem', fontWeight: 700,
                      }}>{c.unreadSuper}</span>
                    )}
                    <div style={{ fontSize: '.65rem', color: '#9ca3af', marginTop: 4 }}>
                      {c.lastMessageAt?.toDate().toLocaleDateString()}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {ctxMenu && (
          <div ref={ctxRef} style={{
            position: 'fixed', left: ctxMenu.x, top: ctxMenu.y, zIndex: 1000,
            background: '#fff', borderRadius: 10, boxShadow: '0 4px 20px rgba(0,0,0,.15)',
            padding: '4px 0', minWidth: 140, overflow: 'hidden',
          }}>
            <button onClick={() => toggleSelect(ctxMenu.convId)}
              style={{ display: 'block', width: '100%', padding: '10px 16px', border: 'none', background: 'none', cursor: 'pointer', fontSize: '.85rem', textAlign: 'left', color: '#1a2332' }}
              onMouseEnter={e => e.currentTarget.style.background = '#f3f4f6'}
              onMouseLeave={e => e.currentTarget.style.background = 'none'}>
              {selectedIds.has(ctxMenu.convId) ? 'Deselect' : 'Select'}
            </button>
            <button onClick={() => deleteConversations([ctxMenu.convId])}
              style={{ display: 'block', width: '100%', padding: '10px 16px', border: 'none', background: 'none', cursor: 'pointer', fontSize: '.85rem', textAlign: 'left', color: '#dc2626' }}
              onMouseEnter={e => e.currentTarget.style.background = '#fef2f2'}
              onMouseLeave={e => e.currentTarget.style.background = 'none'}>
              Delete
            </button>
          </div>
        )}

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          {activeConv ? (
            <AdminChat conversation={activeConv} role="super_admin" otherName={activeConv.orgName || 'Unknown'} />
          ) : (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontSize: '.9rem' }}>
              {selectedIds.size > 0 ? `${selectedIds.size} selected` : 'Select a conversation to start chatting'}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
