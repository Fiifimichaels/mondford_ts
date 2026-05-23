import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { DriverPortalContext } from '../../pages/driver/DriverPortal'
import { updateDriver } from '../../services/firestore'
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth'
import { callResendDriverCredentials } from '../../services/orgService'

const SAFE_FIELDS = ['fullName', 'phone'] as const

function DriverProfile() {
  const { driver, setDriver, org, route, authUser } = useOutletContext<DriverPortalContext>()

  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [editProfileForm, setEditProfileForm] = useState({ fullName: '', phone: '' })
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMsg, setProfileMsg] = useState('')

  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [pwMsg, setPwMsg] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [resettingPw, setResettingPw] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!driver?.id) return
    setSavingProfile(true)
    setProfileMsg('')
    try {
      const safeData: Record<string, string> = {}
      for (const field of SAFE_FIELDS) {
        safeData[field] = editProfileForm[field as keyof typeof editProfileForm]
      }
      await updateDriver(driver.id, safeData)
      setDriver((p: any) => ({ ...p, ...safeData }))
      setProfileMsg('Profile updated successfully.')
      setIsEditingProfile(false)
    } catch {
      setProfileMsg('Failed to update profile.')
    } finally { setSavingProfile(false) }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!(authUser as any)?.email) { setPwMsg('No email on account.'); return }
    if (newPassword !== confirmPassword) { setPwMsg('Passwords do not match.'); return }
    if (newPassword.length < 6) { setPwMsg('Password must be at least 6 characters.'); return }
    setPwMsg('')
    setChangingPassword(true)
    try {
      const credential = EmailAuthProvider.credential((authUser as any).email, currentPassword)
      await reauthenticateWithCredential(authUser as never, credential)
      await updatePassword(authUser as never, newPassword)
      setPwMsg('Password changed successfully.')
      setShowPasswordForm(false)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: any) {
      if (err.code === 'auth/wrong-password') setPwMsg('Current password is incorrect.')
      else setPwMsg(err.message || 'Failed to change password.')
    } finally { setChangingPassword(false) }
  }

  const handleResetPassword = async () => {
    if (!driver?.id) { setPwMsg('Driver profile not found.'); return }
    setPwMsg('')
    setResettingPw(true)
    try {
      await callResendDriverCredentials({ driverId: driver.id })
      setPwMsg('New password sent successfully to your email and phone.')
    } catch (err: any) {
      setPwMsg(err.message || 'Failed to reset password.')
    } finally { setResettingPw(false) }
  }

  return (
    <div style={{
      background: '#fff', borderRadius: 14, padding: 24, maxWidth: 500,
      boxShadow: '0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20, paddingBottom: 16, borderBottom: '1px solid #e2e6ea' }}>
        <div style={{
          width: 56, height: 56, borderRadius: '50%', background: '#008f37', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 22,
        }}>
          {driver.fullName?.charAt(0)?.toUpperCase() || 'D'}
        </div>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{driver.fullName}</h2>
          <p style={{ margin: '2px 0 0', fontSize: '.85rem', color: '#6b7280' }}>{driver.email || driver.phone}</p>
        </div>
      </div>

      {profileMsg && (
        <div style={{
          marginBottom: 16, padding: '10px 14px', borderRadius: 8, fontSize: '.85rem',
          background: profileMsg.includes('success') ? '#d1fae5' : '#fef2f2',
          color: profileMsg.includes('success') ? '#065f46' : '#991b1b',
          border: `1px solid ${profileMsg.includes('success') ? '#a7f3d0' : '#fecaca'}`,
        }}>{profileMsg}</div>
      )}

      {!isEditingProfile ? (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ color: '#64748b', fontSize: '.85rem' }}>License Number</span>
              <span style={{ fontWeight: 500, fontSize: '.85rem' }}>{driver.licenseNumber}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ color: '#64748b', fontSize: '.85rem' }}>Phone</span>
              <span style={{ fontWeight: 500, fontSize: '.85rem' }}>{driver.phone}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ color: '#64748b', fontSize: '.85rem' }}>Email</span>
              <span style={{ fontWeight: 500, fontSize: '.85rem' }}>{driver.email || '—'}</span>
            </div>
            {driver.orgId && (
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: driver.routeId ? 8 : 0, borderBottom: driver.routeId ? '1px solid #f1f5f9' : 'none' }}>
                <span style={{ color: '#64748b', fontSize: '.85rem' }}>Organization</span>
                <span style={{ fontWeight: 500, fontSize: '.85rem' }}>{org?.name || '—'}</span>
              </div>
            )}
            {driver.routeId && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b', fontSize: '.85rem' }}>Booking Route</span>
                <span style={{ fontWeight: 500, fontSize: '.85rem' }}>{route ? `${route.from} → ${route.to}` : '—'}</span>
              </div>
            )}
          </div>
          <div style={{ marginTop: 16 }}>
            <button className="admin-btn admin-btn-secondary" onClick={() => { setIsEditingProfile(true); setEditProfileForm({ fullName: driver.fullName, phone: driver.phone }) }} style={{ padding: '6px 16px', fontSize: '.85rem' }}>
              Edit Profile Details
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={handleSaveProfile}>
          <div className="admin-form-group">
            <label>Full Name</label>
            <input className="admin-input" value={editProfileForm.fullName} onChange={e => setEditProfileForm(p => ({ ...p, fullName: e.target.value }))} required />
          </div>
          <div className="admin-form-group">
            <label>Phone</label>
            <input className="admin-input" type="tel" value={editProfileForm.phone} onChange={e => setEditProfileForm(p => ({ ...p, phone: e.target.value }))} required />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="admin-btn admin-btn-primary" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
            <button type="button" className="admin-btn admin-btn-secondary" onClick={() => { setIsEditingProfile(false); setEditProfileForm({ fullName: driver.fullName, phone: driver.phone }) }}>Cancel</button>
          </div>
        </form>
      )}

      <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid #e2e6ea' }}>
        <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>Security</h3>
        {pwMsg && (
          <div style={{
            marginBottom: 16, padding: '10px 14px', borderRadius: 8, fontSize: '.8rem',
            background: pwMsg.includes('success') ? '#d1fae5' : '#fee2e2',
            color: pwMsg.includes('success') ? '#065f46' : '#991b1b',
            border: `1px solid ${pwMsg.includes('success') ? '#a7f3d0' : '#fecaca'}`,
          }}>{pwMsg}</div>
        )}
        {!showPasswordForm ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
            <button className="admin-btn admin-btn-secondary" onClick={() => setShowPasswordForm(true)}
              style={{ padding: '8px 20px', fontSize: '.85rem' }}>
              Change Password
            </button>
            <button className="admin-btn admin-btn-secondary" onClick={handleResetPassword} disabled={resettingPw}
              style={{ padding: '8px 20px', fontSize: '.85rem', color: '#dc2626', borderColor: '#dc2626' }}>
              {resettingPw ? 'Sending...' : 'Forgot Password? Reset & Send New Password'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleChangePassword}>
            <div className="admin-form-group">
              <label>Current Password</label>
              <input type="password" className="admin-input" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
            </div>
            <div className="admin-form-group">
              <label>New Password</label>
              <input type="password" className="admin-input" value={newPassword} onChange={e => setNewPassword(e.target.value)} required minLength={6} />
            </div>
            <div className="admin-form-group">
              <label>Confirm New Password</label>
              <input type="password" className="admin-input" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="admin-btn admin-btn-primary" disabled={changingPassword}>
                {changingPassword ? 'Changing...' : 'Change Password'}
              </button>
              <button type="button" className="admin-btn admin-btn-secondary" onClick={() => { setShowPasswordForm(false); setPwMsg('') }}>Cancel</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export default DriverProfile