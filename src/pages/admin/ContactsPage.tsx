import { useEffect, useState, useRef } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import { db } from '../../firebase'

interface Contact {
  id: string
  name: string
  email: string
  phone: string
  subject: string
  message: string
}

function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Contact | null>(null)
  const fetched = useRef(false)

  useEffect(() => {
    if (fetched.current) return
    fetched.current = true
    const load = async () => {
      try {
        const snap = await getDocs(collection(db, 'contacts'))
        const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as Contact))
        data.sort((a, b) => {
          const ta = (a as any).createdAt?.toMillis?.() || 0
          const tb = (b as any).createdAt?.toMillis?.() || 0
          return tb - ta
        })
        setContacts(data)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  return (
    <div className="contacts-page">
      <div className="admin-page-header">
        <p className="admin-page-desc">Messages received from the contact form.</p>
      </div>

      {loading ? (
        <div className="admin-loading" style={{ minHeight: 200 }}><div className="spinner" /></div>
      ) : contacts.length === 0 ? (
        <div className="admin-empty-state"><p>No contact messages yet.</p></div>
      ) : (
        <div className="admin-table-card">
          <h2>All Messages ({contacts.length})</h2>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Subject</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map(c => (
                  <tr key={c.id}>
                    <td><span className="admin-cell-name">{c.name}</span></td>
                    <td>{c.email}</td>
                    <td>{c.phone || '—'}</td>
                    <td>{c.subject}</td>
                    <td>
                      <button className="admin-action-edit" onClick={() => setSelected(c)}>View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selected && (
        <div className="modal-overlay" onClick={() => setSelected(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelected(null)}>×</button>
            <div className="modal-header">
              <h2>{selected.subject}</h2>
              <p style={{ color: 'var(--gray-500)', fontSize: '0.9rem' }}>
                From: {selected.name} ({selected.email})
                {selected.phone && <> • {selected.phone}</>}
              </p>
            </div>
            <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, color: 'var(--gray-700)' }}>
              {selected.message}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ContactsPage
