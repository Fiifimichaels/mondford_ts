import { useState, useEffect } from 'react'
import { auth } from '../../firebase'
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential, updateProfile } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../../firebase'
import { updateUserRecord, getLeaveBalance, recalculateLeaveBalance, type LeaveBalanceData } from '../../services/firestore'

function StaffProfilePage() {
  const user = auth.currentUser
  const [displayName, setDisplayName] = useState(user?.displayName || '')
  const [phone, setPhone] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [leaveBalance, setLeaveBalance] = useState<LeaveBalanceData | null>(null)

  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  useEffect(() => {
    if (!user) return
    const load = async () => {
      try {
        const snap = await getDoc(doc(db, 'users', user.uid))
        if (snap.exists()) {
          const data = snap.data()
          if (data.displayName) setDisplayName(data.displayName)
          if (data.phone) setPhone(data.phone)
        }
        const balance = await getLeaveBalance(user.uid)
        if (balance) {
          setLeaveBalance(balance)
        } else {
          await recalculateLeaveBalance(user.uid, user.email || '')
          const refreshed = await getLeaveBalance(user.uid)
          setLeaveBalance(refreshed)
        }
      } catch (err) {
        console.error(err)
      }
    }
    load()
  }, [user])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setSaving(true)
    setMsg('')
    try {
      const finalDisplayName = displayName || user.email?.split('@')[0]
      await updateUserRecord(user.uid, {
        displayName: finalDisplayName,
        phone: phone || undefined,
      })
      await updateProfile(user, { displayName: finalDisplayName }).catch(() => {})
      setMsg('Profile updated successfully.')
    } catch (err: any) {
      setMsg(err.message || 'Failed to update profile.')
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !user.email) return
    if (newPassword !== confirmPassword) {
      setMsg('Passwords do not match.')
      return
    }
    if (newPassword.length < 6) {
      setMsg('Password must be at least 6 characters.')
      return
    }
    setChangingPassword(true)
    setMsg('')
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword)
      await reauthenticateWithCredential(user, credential)
      await updatePassword(user, newPassword)
      setMsg('Password changed successfully.')
      setShowPasswordForm(false)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: any) {
      if (err.code === 'auth/wrong-password') {
        setMsg('Current password is incorrect.')
      } else {
        setMsg(err.message || 'Failed to change password.')
      }
    } finally {
      setChangingPassword(false)
    }
  }

  if (!user) {
    return <div className="admin-loading">Please sign in to view your profile.</div>
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">My Profile</h1>
          <p className="admin-page-desc">Manage your account settings and view your leave balance.</p>
        </div>
      </div>

      {msg && (
        <div className="admin-error-message" style={{
          background: msg.includes('success') || msg.includes('Successfully') ? '#d1fae5' : '#fef2f2',
          borderColor: msg.includes('success') || msg.includes('Successfully') ? '#a7f3d0' : '#fecaca',
          color: msg.includes('success') || msg.includes('Successfully') ? '#065f46' : '#991b1b',
          marginBottom: '20px'
        }}>
          {msg}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        <div className="admin-card">
          <div className="admin-card-header">
            <h3>Account Information</h3>
          </div>
          <div className="admin-card-body" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
              <div className="user-avatar" style={{ width: '64px', height: '64px', fontSize: '1.75rem' }}>
                {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.1rem', color: '#1a2332' }}>{user.displayName || user.email?.split('@')[0]}</div>
                <div style={{ color: '#64748b', fontSize: '0.9rem' }}>{user.email}</div>
              </div>
            </div>

            <form onSubmit={handleSaveProfile}>
              <div className="admin-form-group">
                <label>Display Name</label>
                <input
                  type="text"
                  className="admin-input"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder="Your display name"
                />
              </div>
              <div className="admin-form-group">
                <label>Phone</label>
                <input
                  type="tel"
                  className="admin-input"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="e.g. 0541234567"
                />
              </div>
              <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>

        <div>
          <div className="admin-card" style={{ marginBottom: '24px' }}>
            <div className="admin-card-header">
              <h3>Leave Balance</h3>
            </div>
            <div className="admin-card-body" style={{ padding: '24px' }}>
              {leaveBalance ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '24px', marginBottom: '16px' }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '2rem', fontWeight: 700, color: '#2563eb' }}>{leaveBalance.allocatedDays}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Allocated</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '2rem', fontWeight: 700, color: leaveBalance.usedDays > leaveBalance.allocatedDays ? '#dc2626' : '#059669' }}>
                        {leaveBalance.usedDays}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Used</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '2rem', fontWeight: 700, color: leaveBalance.allocatedDays - leaveBalance.usedDays < 0 ? '#dc2626' : '#7c3aed' }}>
                        {Math.max(0, leaveBalance.allocatedDays - leaveBalance.usedDays)}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Remaining</div>
                    </div>
                  </div>
                  <div style={{ background: '#e2e8f0', borderRadius: '8px', height: '10px', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%',
                      width: `${Math.min(100, (leaveBalance.usedDays / leaveBalance.allocatedDays) * 100)}%`,
                      background: leaveBalance.usedDays > leaveBalance.allocatedDays ? '#dc2626' : '#2563eb',
                      borderRadius: '8px',
                      transition: 'width 0.3s',
                    }} />
                  </div>
                  <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '8px' }}>
                    Leave year: {leaveBalance.year}
                  </p>
                </div>
              ) : (
                <p style={{ color: '#64748b' }}>Leave balance not yet set up.</p>
              )}
            </div>
          </div>

          <div className="admin-card">
            <div className="admin-card-header">
              <h3>Security</h3>
            </div>
            <div className="admin-card-body" style={{ padding: '24px' }}>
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

export default StaffProfilePage
