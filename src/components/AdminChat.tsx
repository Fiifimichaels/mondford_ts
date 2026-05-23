import { useState, useEffect, useRef } from 'react'
import { auth } from '../firebase'
import {
  subscribeAdminChatMessages,
  editAdminChatMessage, deleteAdminChatMessage,
  reactToAdminChatMessage, removeAdminChatReaction, markAdminChatMessageRead,
  resetAdminConversationUnread,
  starAdminChatMessage, unstarAdminChatMessage,
  type AdminConversationData, type AdminChatMessageData,
} from '../services/firestore'
import { callSendAdminChatMessage } from '../services/orgService'

const EMOJI_LIST = ['👍', '❤️', '😂', '😮', '😢', '🙏']

interface Props {
  conversation: AdminConversationData & { id: string }
  role: 'super_admin' | 'org_admin'
  otherName: string
  onBack?: () => void
}

function formatDateLabel(date: Date): string {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const msgDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())

  if (msgDate.getTime() === today.getTime()) return 'Today'
  if (msgDate.getTime() === yesterday.getTime()) return 'Yesterday'
  return date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
}

function shouldShowDateLabel(msg: AdminChatMessageData & { id: string }, prev: (AdminChatMessageData & { id: string }) | undefined): boolean {
  if (!prev) return true
  const currDate = msg.createdAt?.toDate()
  const prevDate = prev.createdAt?.toDate()
  if (!currDate || !prevDate) return false
  return currDate.toDateString() !== prevDate.toDateString()
}

function shouldGroup(msg: AdminChatMessageData & { id: string }, prev: (AdminChatMessageData & { id: string }) | undefined): boolean {
  if (!prev) return false
  if (prev.deletedAt || msg.deletedAt) return false
  if (prev.senderId !== msg.senderId) return false
  const currTime = msg.createdAt?.toDate().getTime() || 0
  const prevTime = prev.createdAt?.toDate().getTime() || 0
  return (currTime - prevTime) < 300000
}

function ChatMessage({ msg, userId, isGrouped, showDateLabel, onReply, onDelete }: {
  msg: AdminChatMessageData & { id: string }
  userId: string
  isGrouped: boolean
  showDateLabel: boolean
  onReply: (msg: AdminChatMessageData & { id: string }) => void
  onDelete: (msg: AdminChatMessageData & { id: string }) => void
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
    await editAdminChatMessage(msg.id!, editText.trim()).catch(() => {})
    setEditing(false)
  }

  const handleDelete = async () => {
    if (!confirm('Unsend this message?')) return
    await deleteAdminChatMessage(msg.id!).catch(() => {})
  }

  const handleReact = async (emoji: string) => {
    try {
      const existing = msg.reactions?.[email]
      if (existing === emoji) {
        await removeAdminChatReaction(msg.id!, email)
      } else {
        await reactToAdminChatMessage(msg.id!, email, emoji)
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
        await unstarAdminChatMessage(msg.id!, email)
      } else {
        await starAdminChatMessage(msg.id!, email)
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
      removeAdminChatReaction(msg.id!, email).catch(() => {})
    } else {
      reactToAdminChatMessage(msg.id!, email, '👍').catch(() => {})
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
      markAdminChatMessageRead(msg.id!, email).catch(() => {})
    }
  }, [])

  if (msg.deletedAt) {
    return (
      <>
        {showDateLabel && <DateLabel msg={msg} />}
        <div style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', marginBottom: 4 }}>
          <div style={{ fontSize: '.75rem', color: '#9ca3af', fontStyle: 'italic', padding: '4px 12px' }}>
            {mine ? 'You unsent a message' : 'Message unsent'}
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      {showDateLabel && <DateLabel msg={msg} />}
      <div ref={msgRef} data-msg-id={msg.id} style={{
        display: 'flex', flexDirection: 'column', alignItems: mine ? 'flex-end' : 'flex-start',
        marginBottom: isGrouped ? 2 : 8,
        animation: 'chatFadeIn .2s ease-out',
      }}
        onMouseEnter={() => setShowActions(true)}
        onMouseLeave={() => { setShowActions(false); setShowEmoji(false) }}
        onContextMenu={handleContextMenu}
        onDoubleClick={handleDoubleClick}>
        {!mine && !isGrouped && (
          <div style={{ fontSize: '.7rem', color: '#6b7280', fontWeight: 600, marginBottom: 2, marginLeft: 4 }}>
            {msg.senderName}
          </div>
        )}
        <div style={{
          maxWidth: '75%', padding: isGrouped ? '6px 14px' : '10px 14px', borderRadius: 16,
          background: mine ? '#008f37' : '#f1f3f5',
          color: mine ? '#fff' : '#1a2332',
          position: 'relative', wordBreak: 'break-word',
          borderBottomRightRadius: mine ? 4 : 16,
          borderBottomLeftRadius: mine ? 16 : 4,
          borderTopRightRadius: mine && isGrouped ? 12 : 16,
          borderTopLeftRadius: !mine && isGrouped ? 12 : 16,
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
              <div style={{
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {msg.replyTo.text}
              </div>
            </div>
          )}
          {msg.messageType === 'service_request' && msg.serviceRequest && (
            <div style={{
              background: mine ? 'rgba(255,255,255,.1)' : '#fff', borderRadius: 12,
              padding: 12, marginBottom: 8, border: '1px solid #e5e7eb',
            }}>
              <div style={{ fontSize: '.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#008f37', marginBottom: 4 }}>
                {msg.serviceRequest.type.replace('_', ' ')} Request
              </div>
              <div style={{ fontWeight: 600, fontSize: '.9rem', marginBottom: 4 }}>{msg.serviceRequest.title}</div>
              <div style={{ fontSize: '.8rem', marginBottom: 4, opacity: 0.8 }}>{msg.serviceRequest.description}</div>
              <div style={{ fontSize: '.8rem', opacity: 0.8 }}>Date: {msg.serviceRequest.dateNeeded} · Passengers: {msg.serviceRequest.passengers}</div>
              {msg.serviceRequest.estimatedCost && (
                <div style={{ fontSize: '.8rem', fontWeight: 600, marginTop: 4 }}>Budget: GH₵ {msg.serviceRequest.estimatedCost}</div>
              )}
              <div style={{ marginTop: 8 }}>
                <span style={{
                  padding: '2px 10px', borderRadius: 12, fontSize: '.7rem', fontWeight: 600,
                  background: msg.serviceRequest.status === 'pending' ? '#fef3c7' : msg.serviceRequest.status === 'reviewing' ? '#dbeafe' : msg.serviceRequest.status === 'accepted' ? '#d1fae5' : '#fee2e2',
                  color: msg.serviceRequest.status === 'pending' ? '#92400e' : msg.serviceRequest.status === 'reviewing' ? '#1e40af' : msg.serviceRequest.status === 'accepted' ? '#065f46' : '#991b1b',
                }}>
                  {msg.serviceRequest.status}
                </span>
              </div>
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
            {typeof msg.text === 'string' && <div style={{ fontSize: '.9rem', lineHeight: 1.5 }}>{msg.text}</div>}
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
              boxShadow: '0 2px 12px rgba(0,0,0,.15)', padding: '6px 10px', zIndex: 20, marginBottom: 4,
            }}>
              {EMOJI_LIST.map(emoji => (
                <button key={emoji} type="button" onClick={() => handleReact(emoji)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.1rem', padding: 2, transition: 'transform .15s' }}
                  onMouseEnter={ev => ev.currentTarget.style.transform = 'scale(1.3)'}
                  onMouseLeave={ev => ev.currentTarget.style.transform = 'scale(1)'}
                >{emoji}</button>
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

        {msg.reactions && typeof msg.reactions === 'object' && Object.keys(msg.reactions).length > 0 && (
          <div style={{ display: 'flex', gap: 2, marginTop: 2, paddingLeft: mine ? 0 : 4, paddingRight: mine ? 4 : 0 }}>
            {Object.entries(msg.reactions).map(([reactEmail, emoji]) => {
              const name = reactEmail.split('@')[0]
              return (
                <span key={reactEmail} className="reaction-pill" data-name={name} style={{
                  fontSize: '.8rem', background: '#f1f3f5', border: '1px solid #e5e7eb',
                  borderRadius: 10, padding: '1px 6px', cursor: 'default', position: 'relative',
                }}>{typeof emoji === 'string' ? emoji : ''}</span>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}

function DateLabel({ msg }: { msg: AdminChatMessageData }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12, marginTop: 12 }}>
      <span style={{
        fontSize: '.7rem', fontWeight: 600, color: '#6b7280', background: '#e5e7eb',
        padding: '4px 14px', borderRadius: 12, textTransform: 'uppercase', letterSpacing: '.03em',
      }}>
        {formatDateLabel(msg.createdAt?.toDate())}
      </span>
    </div>
  )
}

const actionBtnStyle: React.CSSProperties = {
  background: 'none', border: 'none', cursor: 'pointer', fontSize: '.8rem', padding: '4px 6px', borderRadius: 6, lineHeight: 1,
}

function ServiceRequestForm({ onSend }: { onSend: (data: any) => void }) {
  const [show, setShow] = useState(false)
  const formRef = useRef<HTMLDivElement>(null)
  const [type, setType] = useState<'excursion' | 'event_transport' | 'extra_bus' | 'other'>('excursion')
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [date, setDate] = useState('')
  const [passengers, setPassengers] = useState('')
  const [budget, setBudget] = useState('')

  useEffect(() => {
    if (!show) return
    const handler = (e: MouseEvent) => {
      if (formRef.current && !formRef.current.contains(e.target as Node)) setShow(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [show])

  const handleSubmit = () => {
    if (!title.trim() || !date) return
    onSend({
      messageType: 'service_request',
      serviceRequest: { type, title: title.trim(), description: desc.trim(), dateNeeded: date, passengers: parseInt(passengers) || 1, estimatedCost: budget.trim(), status: 'pending' },
    })
    setShow(false); setTitle(''); setDesc(''); setDate(''); setPassengers(''); setBudget('')
  }

  if (!show) return (
    <button onClick={() => setShow(true)} style={{
      background: 'none', border: '1px dashed #008f37', color: '#008f37', borderRadius: 12,
      padding: '8px 16px', fontSize: '.8rem', cursor: 'pointer', whiteSpace: 'nowrap', fontWeight: 500,
      transition: 'all .2s',
    }}
      onMouseEnter={e => { e.currentTarget.style.background = '#f0fdf4'; e.currentTarget.style.borderStyle = 'solid' }}
      onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.borderStyle = 'dashed' }}
    >+ Request Service</button>
  )

  return (
    <div ref={formRef} style={{
      background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 16,
      width: 300, boxShadow: '0 4px 16px rgba(0,0,0,.1)', position: 'absolute', bottom: '100%', right: 0, marginBottom: 8, zIndex: 20,
      animation: 'chatFadeIn .2s ease-out',
    }}>
      <div style={{ fontSize: '.85rem', fontWeight: 700, marginBottom: 12 }}>Request Service</div>
      <select value={type} onChange={e => setType(e.target.value as any)} style={inputStyle}>
        <option value="excursion">Excursion</option><option value="event_transport">Event Transport</option>
        <option value="extra_bus">Extra Bus</option><option value="other">Other</option>
      </select>
      <input placeholder="Title" value={title} onChange={e => setTitle(e.target.value)} style={inputStyle} />
      <textarea placeholder="Description" value={desc} onChange={e => setDesc(e.target.value)} rows={2} style={inputStyle} />
      <input type="date" value={date} onChange={e => setDate(e.target.value)} style={inputStyle} />
      <input type="number" placeholder="Passengers" value={passengers} onChange={e => setPassengers(e.target.value)} style={inputStyle} />
      <input placeholder="Estimated cost (GH₵)" value={budget} onChange={e => setBudget(e.target.value)} style={inputStyle} />
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <button onClick={() => setShow(false)} style={{ flex: 1, padding: '8px', border: '1px solid #e5e7eb', borderRadius: 8, background: '#fff', cursor: 'pointer', fontSize: '.8rem' }}>Cancel</button>
        <button onClick={handleSubmit} style={{ flex: 1, padding: '8px', border: 'none', borderRadius: 8, background: '#008f37', color: '#fff', cursor: 'pointer', fontSize: '.8rem', fontWeight: 600 }}>Send</button>
      </div>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '8px 10px', border: '1px solid #e5e7eb', borderRadius: 8,
  fontSize: '.8rem', marginBottom: 8, boxSizing: 'border-box', outline: 'none',
}

export default function AdminChat({ conversation, role, otherName, onBack }: Props) {
  const [messages, setMessages] = useState<(AdminChatMessageData & { id: string })[]>([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [replyTo, setReplyTo] = useState<(AdminChatMessageData & { id: string }) | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const userId = auth.currentUser?.uid || ''
  const email = auth.currentUser?.email || ''

  useEffect(() => {
    const unsub = subscribeAdminChatMessages(conversation.id, (msgs) => {
      setMessages(msgs)
      const email = auth.currentUser?.email || ''
      if (msgs.length > 0) {
        markAdminChatMessageRead(msgs[msgs.length - 1]?.id || '', email).catch(() => {})
      }
      if (role === 'super_admin') {
        resetAdminConversationUnread(conversation.id, 'unreadSuper').catch(() => {})
      } else {
        resetAdminConversationUnread(conversation.id, 'unreadOrg').catch(() => {})
      }
    })
    return unsub
  }, [conversation.id, role])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  useEffect(() => {
    inputRef.current?.focus()
  }, [conversation.id])

  const handleSend = async (extra?: any) => {
    const msgText = extra?.messageType === 'service_request' ? '' : text.trim()
    if (!msgText && !extra) return
    setSending(true)
    const name = auth.currentUser?.email?.split('@')[0] || 'User'
    try {
      const msgPayload: Omit<AdminChatMessageData, 'id' | 'createdAt'> = {
        conversationId: conversation.id,
        senderId: userId,
        senderName: name,
        senderRole: role,
        text: msgText,
        messageType: extra?.messageType || 'text',
        edited: false,
        editedAt: null,
        deletedAt: null,
        reactions: {},
        readBy: [email],
        serviceRequest: extra?.serviceRequest,
        replyTo: replyTo?.id ? { id: replyTo.id, text: replyTo.text, senderName: replyTo.senderName } : undefined,
      }
      await callSendAdminChatMessage(msgPayload)
      setText('')
      setReplyTo(null)
      inputRef.current?.focus()
    } catch (e) { console.error(e) } finally { setSending(false) }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  const handleInput = () => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 100) + 'px'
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
          <div style={{ fontSize: '.75rem', color: '#6b7280' }}>{role === 'super_admin' ? 'Organization Admin' : 'Super Admin'}</div>
        </div>
      </div>

      <div style={{
        flex: 1, overflowY: 'auto', padding: '16px 20px', background: '#f8fafc',
        display: 'flex', flexDirection: 'column',
      }}>
        {messages.length === 0 ? (
          <div style={{
            flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', color: '#9ca3af', textAlign: 'center', padding: 40,
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48" style={{ opacity: 0.4, marginBottom: 16 }}>
              <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
            </svg>
            <div style={{ fontWeight: 600, fontSize: '.95rem', marginBottom: 4 }}>Start a conversation</div>
            <div style={{ fontSize: '.8rem', maxWidth: 280 }}>
              Send a message below or request a service to get started with {otherName}.
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, idx) => {
              const prev = idx > 0 ? messages[idx - 1] : undefined
              return (
                <ChatMessage
                  key={msg.id}
                  msg={msg}
                  userId={userId}
                  isGrouped={shouldGroup(msg, prev)}
                  showDateLabel={shouldShowDateLabel(msg, prev)}
                  onReply={setReplyTo}
                  onDelete={() => {
                    if (confirm('Unsend this message?')) {
                      deleteAdminChatMessage(msg.id!).catch(() => {})
                    }
                  }}
                />
              )
            })}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      <div style={{
        padding: '12px 20px', borderTop: '1px solid #e5e7eb', background: '#fff', flexShrink: 0,
        position: 'relative',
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
          {role === 'org_admin' && (
            <ServiceRequestForm onSend={handleSend} />
          )}
          <textarea
            ref={inputRef}
            value={text}
            onChange={e => { setText(e.target.value); handleInput() }}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows={1}
            style={{
              flex: 1, padding: '10px 14px', border: '1.5px solid #e5e7eb', borderRadius: 12,
              fontSize: '.9rem', outline: 'none', resize: 'none', fontFamily: 'inherit',
              maxHeight: 100, boxSizing: 'border-box', lineHeight: 1.4,
              transition: 'border-color .2s',
            }}
            onFocus={e => e.currentTarget.style.borderColor = '#008f37'}
            onBlur={e => e.currentTarget.style.borderColor = '#e5e7eb'}
          />
          <button onClick={() => handleSend()} disabled={sending || !text.trim()} style={{
            padding: '10px 24px', border: 'none', borderRadius: 12,
            background: !text.trim() ? '#9ca3af' : '#008f37', color: '#fff',
            cursor: !text.trim() ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: '.9rem',
            whiteSpace: 'nowrap', transition: 'all .2s', flexShrink: 0,
          }}
            onMouseEnter={e => { if (text.trim()) { e.currentTarget.style.background = '#007a2f'; e.currentTarget.style.transform = 'translateY(-1px)' } }}
            onMouseLeave={e => { if (text.trim()) { e.currentTarget.style.background = '#008f37'; e.currentTarget.style.transform = 'none' } }}
          >
            {sending ? 'Sending...' : 'Send'}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes chatFadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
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
          pointer-events: none; animation: chatFadeIn .1s ease-out;
        }
      `}</style>
    </div>
  )
}
