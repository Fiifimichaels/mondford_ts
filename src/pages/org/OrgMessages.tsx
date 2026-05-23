import { useState, useEffect } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  getOrgMessages, markOrgMessageRead,
  type OrganizationData, type OrgMessageData,
} from '../../services/firestore'

function OrgMessages() {
  const { org } = useOutletContext<{ org: OrganizationData & { id: string } }>()
  const [messages, setMessages] = useState<(OrgMessageData & { id: string })[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedMsg, setSelectedMsg] = useState<(OrgMessageData & { id: string }) | null>(null)

  useEffect(() => {
    if (!org?.id) { setLoading(false); return }
    setLoading(true)
    getOrgMessages(org.id).then(setMessages).catch(() => {}).finally(() => setLoading(false))
  }, [org?.id])

  const handleRead = async (msg: OrgMessageData & { id: string }) => {
    setSelectedMsg(msg)
    if (!msg.read) {
      try {
        await markOrgMessageRead(msg.id!)
        setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, read: true } : m))
      } catch {}
    }
  }

  const unreadCount = messages.filter(m => !m.read).length

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>Employee Messages {unreadCount > 0 && <span style={{ fontSize: '.85rem', color: '#008f37' }}>({unreadCount} unread)</span>}</h2>
          <p style={{ color: '#6b7280', fontSize: '.85rem', margin: '4px 0 0' }}>Messages sent by your employees.</p>
        </div>
      </div>

      <div className="admin-card" style={{ padding: 0 }}>
        {loading ? (
          <div className="admin-loading-inline"><div className="spinner" /><p>Loading messages...</p></div>
        ) : messages.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
            <p>No messages from employees yet.</p>
          </div>
        ) : (
          <div>
            {messages.map(msg => (
              <div key={msg.id} onClick={() => handleRead(msg)}
                style={{
                  padding: '14px 20px', borderBottom: '1px solid #e2e6ea', cursor: 'pointer',
                  display: 'flex', gap: 12, alignItems: 'flex-start',
                  background: !msg.read ? '#f0fdf4' : '#fff',
                  transition: 'background .15s',
                }}>
                <div style={{
                  width: 8, height: 8, borderRadius: '50%', marginTop: 6, flexShrink: 0,
                  background: !msg.read ? '#008f37' : 'transparent',
                }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <strong style={{ fontSize: '.9rem', color: '#1a2332' }}>{msg.employeeName}</strong>
                    <span style={{ fontSize: '.75rem', color: '#9ca3af' }}>
                      {msg.createdAt?.toDate?.()?.toLocaleString() || '—'}
                    </span>
                  </div>
                  <p style={{
                    margin: 0, fontSize: '.85rem', color: '#6b7280',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>{msg.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedMsg && (
        <div className="admin-modal-overlay" onClick={() => setSelectedMsg(null)}>
          <div className="admin-modal" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>Message from {selectedMsg.employeeName}</h3>
              <button className="admin-modal-close" onClick={() => setSelectedMsg(null)}>&times;</button>
            </div>
            <div className="admin-modal-body">
              <div style={{ marginBottom: 12, fontSize: '.85rem', color: '#6b7280' }}>
                <strong>Email:</strong> {selectedMsg.employeeEmail}<br />
                <strong>Date:</strong> {selectedMsg.createdAt?.toDate?.()?.toLocaleString() || '—'}
              </div>
              <div style={{
                padding: 16, background: '#f9fafb', borderRadius: 8, fontSize: '.9rem', lineHeight: 1.6, color: '#1a2332',
              }}>
                {selectedMsg.message}
              </div>
            </div>
            <div className="admin-modal-footer">
              <button className="admin-btn admin-btn-secondary" onClick={() => setSelectedMsg(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default OrgMessages
