import { useState, useEffect, useRef } from 'react'
import { auth } from '../firebase'
import {
  subscribeEmployeeChatMessages, sendEmployeeChatMessage,
  editEmployeeChatMessage, deleteEmployeeChatMessage,
  reactToEmployeeChatMessage, removeEmployeeChatReaction, markEmployeeChatMessageRead,
  resetEmployeeConversationUnread,
  starEmployeeChatMessage, unstarEmployeeChatMessage,
  type EmployeeConversationData, type EmployeeChatMessageData,
} from '../services/firestore'

const EMOJI_LIST = ['👍', '❤️', '😂', '😮', '😢', '🙏']

interface Props {
  conversation: EmployeeConversationData & { id: string }
  role: 'org_admin' | 'employee'
  otherName: string
  onBack?: () => void
}

function ChatMessage({ msg, userId, onReply, onDelete }: {
  msg: EmployeeChatMessageData & { id: string }
  userId: string
  onReply: (msg: EmployeeChatMessageData & { id: string }) => void
  onDelete: (msg: EmployeeChatMessageData & { id: string }) => void
}) {
  const [showActions, setShowActions] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(msg.text)
  const [showEmoji, setShowEmoji] = useState(false)
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null)
  const msgRef = useRef<HTMLDivElement>(null)
  const ctxRef = useRef<HTMLDivElement>(null)
  const mine = msg.senderId === userId
  const canEdit = mine && !msg.deletedAt && (Date.now() - msg.createdAt?.toDate().getTime() < 120000)
  const email = auth.currentUser?.email || ''
  const isStarred = msg.starredBy?.includes(email)

  useEffect(() => {
    if (!showEmoji && !ctxMenu) return
    const handler = (e: MouseEvent) => {
      if (showEmoji && msgRef.current && !msgRef.current.contains(e.target as Node)) {
        setShowEmoji(false)
      }
      if (ctxMenu && ctxRef.current && !ctxRef.current.contains(e.target as Node)) {
        setCtxMenu(null)
      }
    }
    const onScroll = () => setCtxMenu(null)
    document.addEventListener('mousedown', handler)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('mousedown', handler)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [showEmoji, ctxMenu])

  const handleEdit = async () => {
    if (!editText.trim() || editText === msg.text) { setEditing(false); return }
    await editEmployeeChatMessage(msg.id!, editText.trim()).catch(() => {})
    setEditing(false)
  }

  const handleDelete = async () => {
    if (!confirm('Unsend this message?')) return
    await deleteEmployeeChatMessage(msg.id!).catch(() => {})
  }

  const handleReact = async (emoji: string) => {
    try {
      const existing = msg.reactions?.[email]
      if (existing === emoji) {
        await removeEmployeeChatReaction(msg.id!, email)
      } else {
        await reactToEmployeeChatMessage(msg.id!, email, emoji)
      }
      setShowEmoji(false)
      setCtxMenu(null)
    } catch (e) { console.error('react failed', e) }
  }

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const x = Math.min(e.clientX, window.innerWidth - 180)
    const y = Math.min(e.clientY, window.innerHeight - 200)
    setCtxMenu({ x, y })
  }

  const handleCtxStar = async () => {
    try {
      if (isStarred) {
        await unstarEmployeeChatMessage(msg.id!, email)
      } else {
        await starEmployeeChatMessage(msg.id!, email)
      }
    } catch (e) { console.error('star failed', e) }
    setCtxMenu(null)
  }

  const handleCtxReply = () => {
    onReply(msg)
    setCtxMenu(null)
  }

  const handleCtxDelete = () => {
    setCtxMenu(null)
    onDelete(msg)
  }

  const handleDoubleClick = () => {
    const existing = msg.reactions?.[email]
    if (existing === '👍') {
      removeEmployeeChatReaction(msg.id!, email).catch(() => {})
    } else {
      reactToEmployeeChatMessage(msg.id!, email, '👍').catch(() => {})
    }
  }

  const handleScrollToOriginal = () => {
    const targetId = msg.replyTo?.id
    if (!targetId) return
    const el = document.querySelector(`[data-msg-id="${CSS.escape(targetId)}"]`) as HTMLElement
    if (el) {
      el.style.transition = 'background .3s'
      el.style.background = '#fef3c7'
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setTimeout(() => { el.style.background = '' }, 1500)
    }
  }

  const isRead = msg.readBy?.includes(email)

  useEffect(() => {
    if (!isRead && !mine) {
      markEmployeeChatMessageRead(msg.id!, email).catch(() => {})
    }
  }, [])

  if (msg.deletedAt) {
    return (
      <div style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', marginBottom: 4 }}>
        <div style={{ fontSize: '.75rem', color: '#9ca3af', fontStyle: 'italic', padding: '4px 12px' }}>
          {mine ? 'You unsent a message' : 'Message unsent'}
        </div>
      </div>
    )
  }

  return (
    <div ref={msgRef} data-msg-id={msg.id} style={{ display: 'flex', flexDirection: 'column', alignItems: mine ? 'flex-end' : 'flex-start', marginBottom: 4 }}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => { setShowActions(false); setShowEmoji(false) }}
      onContextMenu={handleContextMenu}
      onDoubleClick={handleDoubleClick}>
      <div style={{
        maxWidth: '75%', padding: '10px 14px', borderRadius: 16,
        background: mine ? '#008f37' : '#f1f3f5',
        color: mine ? '#fff' : '#1a2332',
        position: 'relative', wordBreak: 'break-word',
        borderBottomRightRadius: mine ? 4 : 16,
        borderBottomLeftRadius: mine ? 16 : 4,
        cursor: 'context-menu',
      }}>
        {msg.replyTo && (
          <div onClick={handleScrollToOriginal} style={{
            padding: '6px 10px', marginBottom: 6, borderRadius: 8,
            background: mine ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.04)',
            borderLeft: `3px solid ${mine ? 'rgba(255,255,255,.4)' : '#008f37'}`,
            fontSize: '.8rem', opacity: 0.85, cursor: 'pointer',
            transition: 'opacity .15s',
          }}
            onMouseEnter={e => e.currentTarget.style.opacity = '1'}
            onMouseLeave={e => e.currentTarget.style.opacity = '0.85'}>
            <div style={{ fontWeight: 600, fontSize: '.7rem', marginBottom: 2 }}>
              ↪ {msg.replyTo.senderName}
            </div>
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {msg.replyTo.text}
            </div>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
          {msg.text && <div style={{ fontSize: '.9rem', lineHeight: 1.5 }}>{msg.text}</div>}
          {isStarred && <span style={{ fontSize: '.75rem', flexShrink: 0, marginTop: 1 }}>⭐</span>}
        </div>
        {msg.edited && <span style={{ fontSize: '.65rem', opacity: 0.6, marginLeft: 6 }}>edited</span>}
        {editing && (
          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <input
              value={editText}
              onChange={e => setEditText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleEdit() } }}
              style={{
                flex: 1, padding: '6px 10px', border: '1px solid #008f37', borderRadius: 8,
                fontSize: '.85rem', outline: 'none', fontFamily: 'inherit',
              }}
              autoFocus
            />
            <button onClick={handleEdit} style={{ padding: '4px 10px', border: 'none', borderRadius: 8, background: '#008f37', color: '#fff', cursor: 'pointer', fontSize: '.8rem' }}>Save</button>
            <button onClick={() => setEditing(false)} style={{ padding: '4px 10px', border: '1px solid #e5e7eb', borderRadius: 8, background: '#fff', cursor: 'pointer', fontSize: '.8rem' }}>Cancel</button>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
          <span style={{ fontSize: '.65rem', opacity: 0.6 }}>
            {msg.createdAt?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          {mine && (
            <span style={{ fontSize: '.7rem', opacity: isRead ? 0.9 : 0.4 }}>
              {isRead ? '✓✓' : '✓'}
            </span>
          )}
        </div>

        {showActions && !editing && !showEmoji && (
          <div style={{
            position: 'absolute', top: -22, [mine ? 'right' : 'left']: 0,
            display: 'flex', gap: 2, background: '#fff', borderRadius: 8,
            boxShadow: '0 2px 8px rgba(0,0,0,.12)', padding: 2, zIndex: 10,
          }}>
            {canEdit && (
              <button type="button" onClick={() => { setEditing(true); setEditText(msg.text) }} style={actionBtnStyle} title="Edit">✏️</button>
            )}
            <button type="button" onClick={() => { setShowEmoji(true); setCtxMenu(null) }} style={actionBtnStyle} title="React">😊</button>
            <button type="button" onClick={() => onReply(msg)} style={actionBtnStyle} title="Reply">↩️</button>
            {canEdit && (
              <button type="button" onClick={handleDelete} style={actionBtnStyle} title="Unsend">🗑️</button>
            )}
          </div>
        )}

        {showEmoji && (
          <div style={{
            position: 'absolute', bottom: '100%', [mine ? 'right' : 'left']: 0,
            display: 'flex', gap: 4, background: '#fff', borderRadius: 20,
            boxShadow: '0 2px 12px rgba(0,0,0,.15)', padding: '6px 10px', zIndex: 10, marginBottom: 4,
          }}>
            {EMOJI_LIST.map(emoji => (
              <button key={emoji} type="button" onClick={() => handleReact(emoji)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.1rem', padding: 2 }}>{emoji}</button>
            ))}
          </div>
        )}
      </div>

      {ctxMenu && (
        <div ref={ctxRef} style={{
          position: 'fixed', top: ctxMenu.y, left: ctxMenu.x, zIndex: 1000,
          background: '#fff', borderRadius: 12, boxShadow: '0 4px 20px rgba(0,0,0,.15)',
          padding: '4px 0', minWidth: 160, overflow: 'hidden',
        }}>
          <div className="ctx-item" onClick={handleCtxStar}>
            <span style={{ width: 20, textAlign: 'center' }}>{isStarred ? '⭐' : '☆'}</span>
            <span>{isStarred ? 'Unstar' : 'Star'}</span>
          </div>
          <div className="ctx-item" onClick={handleCtxReply}>
            <span style={{ width: 20, textAlign: 'center' }}>↩️</span>
            <span>Reply</span>
          </div>
          <div className="ctx-item" style={{ position: 'relative', cursor: 'default' }}
            onMouseEnter={e => { const sub = e.currentTarget.querySelector('.ctx-submenu') as HTMLElement; if (sub) sub.style.display = 'flex' }}
            onMouseLeave={e => { const sub = e.currentTarget.querySelector('.ctx-submenu') as HTMLElement; if (sub) sub.style.display = 'none' }}>
            <span style={{ width: 20, textAlign: 'center' }}>😊</span>
            <span>React</span>
            <span style={{ marginLeft: 'auto', fontSize: '.7rem' }}>▶</span>
            <div className="ctx-submenu" style={{
              display: 'none', position: 'absolute', left: '100%', top: 0,
              background: '#fff', borderRadius: 12, boxShadow: '0 4px 20px rgba(0,0,0,.15)',
              padding: '6px 10px', whiteSpace: 'nowrap', zIndex: 1001, gap: 4,
            }}>
              {EMOJI_LIST.map(emoji => (
                <button key={emoji} type="button" onClick={() => handleReact(emoji)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem', padding: '2px 4px' }}
                >{emoji}</button>
              ))}
            </div>
          </div>
          {canEdit && (
            <div className="ctx-item" onClick={handleCtxDelete}>
              <span style={{ width: 20, textAlign: 'center' }}>🗑️</span>
              <span>Delete</span>
            </div>
          )}
        </div>
      )}

      {msg.reactions && Object.keys(msg.reactions).length > 0 && (
        <div style={{ display: 'flex', gap: 2, marginTop: 2, paddingLeft: mine ? 0 : 4, paddingRight: mine ? 4 : 0 }}>
          {Object.entries(msg.reactions).map(([reactEmail, emoji]) => {
            const name = reactEmail.split('@')[0]
            return (
              <span key={reactEmail} className="reaction-pill" data-name={name} style={{
                fontSize: '.8rem', background: '#f1f3f5', border: '1px solid #e5e7eb',
                borderRadius: 10, padding: '1px 6px', cursor: 'default', position: 'relative',
              }}>{emoji}</span>
            )
          })}
        </div>
      )}
    </div>
  )
}

const actionBtnStyle: React.CSSProperties = {
  background: 'none', border: 'none', cursor: 'pointer', fontSize: '.8rem', padding: '4px 6px', borderRadius: 6, lineHeight: 1,
}

export default function EmployeeChat({ conversation, role, otherName, onBack }: Props) {
  const [messages, setMessages] = useState<(EmployeeChatMessageData & { id: string })[]>([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [replyTo, setReplyTo] = useState<(EmployeeChatMessageData & { id: string }) | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const userId = auth.currentUser?.uid || ''
  const email = auth.currentUser?.email || ''
  const otherId = conversation.participantIds.find(id => id !== userId)
  const otherRole = otherId ? conversation.participantRoles?.[otherId] : ''
  const otherRoleLabel = otherRole === 'org_admin' ? 'Admin' : otherRole === 'employee' ? 'Employee' : ''

  useEffect(() => {
    const unsub = subscribeEmployeeChatMessages(conversation.id, (msgs) => {
      setMessages(msgs)
      const email = auth.currentUser?.email || ''
      if (msgs.length > 0) {
        markEmployeeChatMessageRead(msgs[msgs.length - 1]?.id || '', email).catch(() => {})
      }
      const uid = auth.currentUser?.uid || ''
      if (uid) {
        resetEmployeeConversationUnread(conversation.id, uid).catch(() => {})
      }
    })
    return unsub
  }, [conversation.id])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  const handleSend = async () => {
    const msgText = text.trim()
    if (!msgText) return
    setSending(true)
    const name = auth.currentUser?.email?.split('@')[0] || 'User'
    try {
      await sendEmployeeChatMessage({
        conversationId: conversation.id,
        senderId: userId,
        senderName: name,
        senderRole: role === 'org_admin' ? 'org_admin' : 'employee',
        text: msgText,
        edited: false,
        editedAt: null,
        deletedAt: null,
        reactions: {},
        readBy: [email],
        replyTo: replyTo?.id ? { id: replyTo.id, text: replyTo.text, senderName: replyTo.senderName } : undefined,
      })
      setText('')
      setReplyTo(null)
      inputRef.current?.focus()
    } catch (e) { console.error(e) } finally { setSending(false) }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  const handleCancelReply = () => {
    setReplyTo(null)
    inputRef.current?.focus()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{
        padding: '14px 20px', borderBottom: '1px solid #e5e7eb', display: 'flex',
        alignItems: 'center', gap: 12, background: '#fff', flexShrink: 0,
      }}>
        {onBack && (
          <button onClick={onBack} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem', padding: 4 }}>←</button>
        )}
        <div style={{
          width: 40, height: 40, borderRadius: '50%', background: '#008f37',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontWeight: 700, fontSize: '1rem', flexShrink: 0,
        }}>
          {otherName.charAt(0).toUpperCase()}
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: '.95rem', color: '#1a2332' }}>{otherName}</div>
          <div style={{ fontSize: '.75rem', color: '#6b7280' }}>{otherRoleLabel || (role === 'org_admin' ? 'Employee' : 'Admin')}</div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', background: '#f8fafc' }}>
        {messages.map(msg => (
          <ChatMessage
            key={msg.id}
            msg={msg}
            userId={userId}
            onReply={setReplyTo}
            onDelete={() => {
              if (confirm('Unsend this message?')) {
                deleteEmployeeChatMessage(msg.id!).catch(() => {})
              }
            }}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      <div style={{
        padding: '12px 20px', borderTop: '1px solid #e5e7eb', background: '#fff', flexShrink: 0,
      }}>
        {replyTo && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px',
            marginBottom: 8, background: '#f0fdf4', borderRadius: 8, fontSize: '.8rem',
            borderLeft: '3px solid #008f37',
          }}>
            <span style={{ fontWeight: 600, color: '#008f37', whiteSpace: 'nowrap' }}>
              ↩ Replying to {replyTo.senderName}
            </span>
            <span style={{
              flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              color: '#4b5563',
            }}>
              {replyTo.text}
            </span>
            <button onClick={handleCancelReply} style={{
              background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem',
              color: '#6b7280', padding: '2px 4px', lineHeight: 1,
            }}>✕</button>
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <textarea
            ref={inputRef}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows={1}
            style={{
              flex: 1, padding: '10px 14px', border: '1.5px solid #e5e7eb', borderRadius: 12,
              fontSize: '.9rem', outline: 'none', resize: 'none', fontFamily: 'inherit',
              maxHeight: 100, boxSizing: 'border-box',
            }}
          />
          <button onClick={handleSend} disabled={sending || !text.trim()} style={{
            padding: '10px 20px', border: 'none', borderRadius: 12,
            background: !text.trim() ? '#9ca3af' : '#008f37', color: '#fff',
            cursor: !text.trim() ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: '.9rem',
            whiteSpace: 'nowrap',
          }}>Send</button>
        </div>
      </div>

      <style>{`
        .ctx-item {
          display: flex; align-items: center; gap: 8px; padding: 8px 14px;
          font-size: .85rem; cursor: pointer; color: #1a2332;
        }
        .ctx-item:hover { background: #f3f4f6; }
        .reaction-pill[data-name]:hover::after {
          content: attr(data-name);
          position: absolute; bottom: calc(100% + 4px); left: 50%; transform: translateX(-50%);
          background: #1a2332; color: #fff; font-size: .65rem; padding: 2px 8px;
          border-radius: 6px; white-space: nowrap; z-index: 100;
          pointer-events: none;
        }
      `}</style>
    </div>
  )
}
