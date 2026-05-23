import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { auth } from '../../firebase'
import { getOrganizationByAdmin } from '../../services/firestore'
import { callSendOTP, callVerifyOTP } from '../../services/orgService'
import heroBg from '../../assets/hero.jpg'

function OrgVerifyOTP() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [step, setStep] = useState<'request' | 'verify'>('request')
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [orgId, setOrgId] = useState(searchParams.get('orgId') || '')
  const [email, setEmail] = useState(searchParams.get('email') || '')

  const handleRequestOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim()) {
      setError('Email is required.')
      return
    }
    setLoading(true)
    try {
      // Try to find org via current user or direct ID
      let foundOrgId = orgId || ''
      if (!foundOrgId) {
        const user = auth.currentUser
        if (user) {
          const org = await getOrganizationByAdmin(user.uid)
          if (org) foundOrgId = org.id!
        }
      }
      if (!foundOrgId) {
        setError('Could not identify your organization. Use the link from your email.')
        setLoading(false)
        return
      }
      setOrgId(foundOrgId)
      await callSendOTP({ orgId: foundOrgId, email })
      setStep('verify')
    } catch (err: any) {
      setError(err.message || 'Failed to send OTP.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!otp.trim()) {
      setError('Enter the OTP code sent to your email.')
      return
    }
    setLoading(true)
    try {
      await callVerifyOTP({ orgId, email, otp: otp.trim() })
      setSuccess(true)
      setTimeout(() => navigate('/org/admin/dashboard', { replace: true }), 2000)
    } catch (err: any) {
      setError(err.message || 'Invalid OTP.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-wrapper">
      <section className="page-hero" style={{
        background: `linear-gradient(135deg, rgba(0,143,55,.55), rgba(0,120,46,.65), rgba(0,107,40,.7)), url(${heroBg})`,
        backgroundSize: 'cover', backgroundPosition: 'center',
      }}>
        <div className="page-hero-overlay" />
        <div className="page-hero-content">
          <h1>Verify Your Account</h1>
          <p>Complete your organization dashboard setup</p>
        </div>
      </section>

      <section className="subscribe-section">
        <div className="subscribe-container" style={{ maxWidth: 460 }}>
          {success ? (
            <div className="subscribe-success">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="64" height="64">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <path d="m9 11 3 3L22 4" />
              </svg>
              <h2>Setup Complete!</h2>
              <p>Your organization dashboard is ready. Redirecting you now...</p>
            </div>
          ) : step === 'request' ? (
            <form onSubmit={handleRequestOTP} className="subscribe-form" style={{ marginTop: 0 }}>
              <h2 style={{ marginBottom: 8 }}>Request Setup OTP</h2>
              <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: 20 }}>
                An OTP will be sent to your email and phone to set up your organization dashboard.
              </p>
              {error && <div className="form-error" style={{ marginBottom: 16 }}>{error}</div>}
              <div className="modal-form-group">
                <label>Email Address</label>
                <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@company.com" />
              </div>
              <button type="submit" className="modal-submit" disabled={loading}>
                {loading ? 'Sending OTP...' : 'Send OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} className="subscribe-form" style={{ marginTop: 0 }}>
              <h2 style={{ marginBottom: 8 }}>Enter OTP</h2>
              <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: 20 }}>
                A 6-digit code was sent to <strong>{email}</strong>. Check your email and phone.
              </p>
              {error && <div className="form-error" style={{ marginBottom: 16 }}>{error}</div>}
              <div className="modal-form-group">
                <label>OTP Code</label>
                <input
                  type="text"
                  required
                  placeholder="000000"
                  value={otp}
                  onChange={e => setOtp(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                  style={{ fontSize: '1.5rem', letterSpacing: '8px', textAlign: 'center' }}
                  maxLength={6}
                />
              </div>
              <button type="submit" className="modal-submit" disabled={loading}>
                {loading ? 'Verifying...' : 'Verify OTP'}
              </button>
              <p style={{ textAlign: 'center', marginTop: 16, fontSize: '.8rem', color: '#6b7280' }}>
                Didn't receive the code?{' '}
                <button type="button" className="link-btn" onClick={handleRequestOTP}>Resend OTP</button>
              </p>
            </form>
          )}
        </div>
      </section>
    </div>
  )
}

export default OrgVerifyOTP
