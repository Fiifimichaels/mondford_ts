import { useState, useEffect } from 'react'
import { getSocialLinks, saveSocialLinks, type SocialLink } from '../../services/firestore'

const PLATFORM_ICONS: Record<string, string> = {
  facebook: 'M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z',
  instagram: 'M16 4H8a4 4 0 00-4 4v8a4 4 0 004 4h8a4 4 0 004-4V8a4 4 0 00-4-4zm-4 11a3 3 0 110-6 3 3 0 010 6zm3.5-6.5a1 1 0 110-2 1 1 0 010 2z',
  twitter: 'M23 3a10.9 10.9 0 01-3.14 1.53 4.48 4.48 0 00-7.86 3v1A10.66 10.66 0 013 4s-4 9 5 13a11.64 11.64 0 01-7 2c9 5 20 0 20-11.5a4.5 4.5 0 00-.08-.83A7.72 7.72 0 0023 3z',
  tiktok: 'M9 12a4 4 0 100 8 4 4 0 000-8zm0 0V4h4v2a4 4 0 004 4',
  youtube: 'M22.54 6.42a2.78 2.78 0 00-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 00-1.94 2A29 29 0 001 11.75a29 29 0 00.46 5.33A2.78 2.78 0 003.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 001.94-2 29 29 0 00.46-5.25 29 29 0 00-.46-5.33zM10 15.09V8.41l5.5 3.34z',
  linkedin: 'M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2zM4 6a2 2 0 100-4 2 2 0 000 4z',
  whatsapp: 'M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z',
}

const DEFAULT_ICON = 'M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71'

function MediaPage() {
  const [links, setLinks] = useState<SocialLink[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const data = await getSocialLinks()
      setLinks(data)
    } catch (err) {
      console.error('Failed to load social links:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      await saveSocialLinks(links)
    } catch (err) {
      console.error('Failed to save social links:', err)
    } finally {
      setSaving(false)
    }
  }

  const addLink = () => {
    setLinks(prev => [...prev, { platform: '', url: '', icon: 'facebook', active: true, order: prev.length }])
  }

  const updateLink = (index: number, field: keyof SocialLink, value: any) => {
    setLinks(prev => prev.map((l, i) => i === index ? { ...l, [field]: value } : l))
  }

  const removeLink = (index: number) => {
    setLinks(prev => prev.filter((_, i) => i !== index).map((l, i) => ({ ...l, order: i })))
  }

  const moveLink = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= links.length) return
    setLinks(prev => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]]
      return next.map((l, i) => ({ ...l, order: i }))
    })
  }

  if (loading) return <div className="admin-loading-inline"><div className="spinner" /><p>Loading media links...</p></div>

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Social Media</h2>
          <p style={{ color: '#6b7280', fontSize: '.85rem', margin: '4px 0 0' }}>Manage social media links displayed in the website footer.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="admin-btn admin-btn-primary" onClick={addLink}>+ Add Account</button>
          <button className="admin-btn" onClick={handleSave} disabled={saving}
            style={{ background: '#008f37', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: 8, cursor: saving ? 'not-allowed' : 'pointer', fontSize: '.85rem', opacity: saving ? .7 : 1 }}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      <div className="admin-card" style={{ padding: 0 }}>
        {links.length === 0 ? (
          <div className="admin-empty-state" style={{ padding: '60px 20px', textAlign: 'center', color: '#6b7280' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48" style={{ color: '#d1d5db', marginBottom: 12 }}>
              <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
            </svg>
            <p>No social media links yet.</p>
            <button className="admin-btn admin-btn-primary" onClick={addLink} style={{ marginTop: 8 }}>Add your first account</button>
          </div>
        ) : (
          <>
            <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e6ea' }}>
              <span style={{ fontWeight: 600, fontSize: '.9rem', color: '#1a2332' }}>{links.length} link(s)</span>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 40 }}>#</th>
                    <th style={{ width: 50 }}>Icon</th>
                    <th>Platform</th>
                    <th>URL</th>
                    <th style={{ width: 80 }}>Active</th>
                    <th style={{ width: 140 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {links.map((link, i) => (
                    <tr key={i}>
                      <td style={{ color: '#9ca3af', fontSize: '.85rem' }}>{i + 1}</td>
                      <td>
                        <select className="admin-input" value={link.icon} onChange={e => updateLink(i, 'icon', e.target.value)}
                          style={{ width: 80, padding: '4px 6px', fontSize: '.8rem' }}>
                          {Object.keys(PLATFORM_ICONS).map(p => <option key={p} value={p}>{p}</option>)}
                          <option value="__other__">Other</option>
                        </select>
                      </td>
                      <td>
                        <input className="admin-input" value={link.platform} onChange={e => updateLink(i, 'platform', e.target.value)}
                          placeholder="Platform name" style={{ width: 140, fontSize: '.85rem' }} />
                      </td>
                      <td>
                        <input className="admin-input" value={link.url} onChange={e => updateLink(i, 'url', e.target.value)}
                          placeholder="https://..." style={{ width: '100%', minWidth: 200, fontSize: '.85rem' }} />
                      </td>
                      <td>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '.85rem' }}>
                          <input type="checkbox" checked={link.active} onChange={e => updateLink(i, 'active', e.target.checked)} />
                          {link.active ? 'Yes' : 'No'}
                        </label>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="admin-action-edit" onClick={() => moveLink(i, -1)} disabled={i === 0}
                            style={i === 0 ? { opacity: .3, cursor: 'default', border: 'none', background: 'none' } : { border: 'none', background: 'none', cursor: 'pointer', color: '#6b7280', fontSize: '.8rem' }}>↑</button>
                          <button className="admin-action-edit" onClick={() => moveLink(i, 1)} disabled={i === links.length - 1}
                            style={i === links.length - 1 ? { opacity: .3, cursor: 'default', border: 'none', background: 'none' } : { border: 'none', background: 'none', cursor: 'pointer', color: '#6b7280', fontSize: '.8rem' }}>↓</button>
                          <button className="admin-action-delete" onClick={() => removeLink(i)}
                            style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#dc2626', fontSize: '.8rem' }}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="admin-card" style={{ marginTop: 20, padding: 20 }}>
        <h4 style={{ margin: '0 0 12px', fontSize: '.9rem' }}>Preview</h4>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          {links.filter(l => l.active && l.platform && l.url).length === 0 ? (
            <span style={{ color: '#9ca3af', fontSize: '.85rem' }}>No active links to preview.</span>
          ) : (
            links.filter(l => l.active && l.platform && l.url).map((l, i) => (
              <a key={i} href={l.url} target="_blank" rel="noopener noreferrer"
                style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#008f37', textDecoration: 'none', fontSize: '.85rem' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="18" height="18">
                  <path d={PLATFORM_ICONS[l.icon] || DEFAULT_ICON} />
                </svg>
                {l.platform}
              </a>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

export default MediaPage