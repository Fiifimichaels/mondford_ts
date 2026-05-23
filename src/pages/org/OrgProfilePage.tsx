import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { auth } from '../../firebase'
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth'
import { updateOrganization, type OrganizationData } from '../../services/firestore'

function OrgProfilePage() {
  const { org } = useOutletContext<{ org: (OrganizationData & { id: string }) | null; role: string }>()
  const user = auth.currentUser

  const [name, setName] = useState(org?.name || '')
  const [contactPhone, setContactPhone] = useState(org?.contactPhone || '')
  const [contactEmail, setContactEmail] = useState(org?.contactEmail || '')
  const [address, setAddress] = useState(org?.address || '')
  
  const [savingOrg, setSavingOrg] = useState(false)
  const [orgMsg, setOrgMsg] = useState('')

  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [pwMsg, setPwMsg] = useState('')

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!org) return
    setSavingOrg(true)
    setOrgMsg('')
    try {
      await updateOrganization(org.id, {
        name,
        contactPhone,
        contactEmail,
        address,
      })
      setOrgMsg('Organization details updated successfully.')
    } catch (err: any) {
      setOrgMsg(err.message || 'Failed to update organization.')
    } finally {
      setSavingOrg(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !user.email) return
    if (newPassword !== confirmPassword) {
      setPwMsg('Passwords do not match.')
      return
    }
    if (newPassword.length < 6) {
      setPwMsg('Password must be at least 6 characters.')
      return
    }
    setChangingPassword(true)
    setPwMsg('')
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword)
      await reauthenticateWithCredential(user, credential)
      await updatePassword(user, newPassword)
      setPwMsg('Password changed successfully.')
      setShowPasswordForm(false)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: any) {
      if (err.code === 'auth/wrong-password') {
        setPwMsg('Current password is incorrect.')
      } else {
        setPwMsg(err.message || 'Failed to change password.')
      }
    } finally {
      setChangingPassword(false)
    }
  }

  if (!org) {
    return <div className="admin-loading"><div className="spinner" /><p>Loading profile...</p></div>
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">My Profile</h1>
          <p className="admin-page-desc">Manage your organization details and security settings.</p>
        </div>
      </div>

      <div className="org-profile-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        <div className="admin-card">
          <div className="admin-card-header">
            <h3>Organization Information</h3>
          </div>
          <div className="admin-card-body" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
              <div className="user-avatar" style={{ width: '64px', height: '64px', fontSize: '1.75rem', background: '#008f37', color: '#fff' }}>
                {org.name?.charAt(0).toUpperCase()}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.1rem', color: '#1a2332' }}>{org.name}</div>
                <div style={{ color: '#64748b', fontSize: '0.9rem' }}>Code: {org.uniqueId}</div>
              </div>
            </div>

            {orgMsg && (
              <div style={{
                marginBottom: '20px', padding: '10px 14px', borderRadius: '8px', fontSize: '0.85rem',
                background: orgMsg.includes('success') ? '#d1fae5' : '#fef2f2',
                color: orgMsg.includes('success') ? '#065f46' : '#991b1b',
                border: `1px solid ${orgMsg.includes('success') ? '#a7f3d0' : '#fecaca'}`
              }}>
                {orgMsg}
              </div>
            )}

            <form onSubmit={handleSaveOrg}>
              <div className="admin-form-group">
                <label>Organization Name</label>
                <input
                  type="text"
                  className="admin-input"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                />
              </div>
              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Contact Phone</label>
                  <input
                    type="tel"
                    className="admin-input"
                    value={contactPhone}
                    onChange={e => setContactPhone(e.target.value)}
                    required
                  />
                </div>
                <div className="admin-form-group">
                  <label>Contact Email</label>
                  <input
                    type="email"
                    className="admin-input"
                    value={contactEmail}
                    onChange={e => setContactEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="admin-form-group">
                <label>Address</label>
                <textarea
                  className="admin-input"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  rows={2}
                />
              </div>
              <button type="submit" className="admin-btn admin-btn-primary" disabled={savingOrg}>
                {savingOrg ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>

        <div>
          <div className="admin-card">
            <div className="admin-card-header">
              <h3>Security</h3>
            </div>
            <div className="admin-card-body" style={{ padding: '24px' }}>
              <p style={{ color: '#64748b', fontSize: '0.85rem', marginBottom: '16px' }}>
                Change the password for your admin account ({user?.email}).
              </p>

              {pwMsg && (
                <div style={{
                  marginBottom: '20px', padding: '10px 14px', borderRadius: '8px', fontSize: '0.85rem',
                  background: pwMsg.includes('success') ? '#d1fae5' : '#fef2f2',
                  color: pwMsg.includes('success') ? '#065f46' : '#991b1b',
                  border: `1px solid ${pwMsg.includes('success') ? '#a7f3d0' : '#fecaca'}`
                }}>
                  {pwMsg}
                </div>
              )}

              {!showPasswordForm ? (
                <button
                  className="admin-btn admin-btn-secondary"
                  onClick={() => setShowPasswordForm(true)}
                >
                  Change Password
                </button>
              ) : (
                <form onSubmit={handleChangePassword}>
                  <div className="admin-form-group">
                    <label>Current Password</label>
                    <input
                      type="password"
                      className="admin-input"
                      value={currentPassword}
                      onChange={e => setCurrentPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="admin-form-group">
                    <label>New Password</label>
                    <input
                      type="password"
                      className="admin-input"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      required
                      minLength={6}
                    />
                  </div>
                  <div className="admin-form-group">
                    <label>Confirm New Password</label>
                    <input
                      type="password"
                      className="admin-input"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button type="submit" className="admin-btn admin-btn-primary" disabled={changingPassword}>
                      {changingPassword ? 'Changing...' : 'Change Password'}
                    </button>
                    <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setShowPasswordForm(false)}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default OrgProfilePage
