import { useState, useEffect } from 'react'
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from 'firebase/auth'
import { auth } from '../firebase'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { getUserRole, logActivity } from '../services/firestore'
import heroBg from '../assets/hero.jpg'
import logoImg from '../assets/logo.png'
import SEO from '../components/SEO'

const REMEMBER_EMAIL_KEY = 'admin_login_email'

function AdminLoginPage() {
  const [email, setEmail] = useState(() => localStorage.getItem(REMEMBER_EMAIL_KEY) || '')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()

  const [error, setError] = useState(location.state?.error || '')
  const [loading, setLoading] = useState(false)
  const [resetSent, setResetSent] = useState(false)

  useEffect(() => {
    if (remember && email) {
      localStorage.setItem(REMEMBER_EMAIL_KEY, email)
    } else if (!remember) {
      localStorage.removeItem(REMEMBER_EMAIL_KEY)
    }
  }, [remember, email])

  const handleRemember = (checked: boolean) => {
    setRemember(checked)
    if (!checked) {
      localStorage.removeItem(REMEMBER_EMAIL_KEY)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence)
      const cred = await signInWithEmailAndPassword(auth, email, password)
      const role = await getUserRole(cred.user.uid)
      if (role !== 'super_admin') {
        await auth.signOut()
        setError('Access denied. System administrators only.')
        setLoading(false)
        return
      }
      await logActivity({ userName: email.split('@')[0], userEmail: email, action: 'Login', details: 'Admin portal login' }).catch(() => {})
      navigate('/admin/dashboard')
    } catch (err: any) {
      const code = err.code
      if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
        setError('Invalid email or password.')
      } else if (code === 'auth/too-many-requests') {
        setError('Too many attempts. Try again later.')
      } else {
        setError(err.message || 'Sign in failed.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleReset = async () => {
    if (!email.trim()) {
      setError('Enter your email first, then click Forgot Password.')
      return
    }
    setError('')
    setResetSent(false)
    try {
      await sendPasswordResetEmail(auth, email, {
        url: window.location.origin + '/login',
        handleCodeInApp: false,
      })
      setResetSent(true)
    } catch (err: any) {
      const code = err.code
      if (code === 'auth/user-not-found') {
        setError('No account found with this email.')
      } else if (code === 'auth/too-many-requests') {
        setError('Too many attempts. Please try again later.')
      } else if (code === 'auth/invalid-email') {
        setError('Invalid email address.')
      } else {
        setError(err.message || 'Failed to send reset email.')
      }
    }
  }

  return (
    <>
      <SEO title="Admin Login – Mondford Transport" description="Admin portal sign in for Mondford Transport staff and system administrators." path="/login" />
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        backgroundColor: '#f9fafb',
      }}>
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '40px',
          background: `linear-gradient(135deg, rgba(0,143,55,.8), rgba(0,107,40,.9)), url(${heroBg})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          color: '#fff',
        }} className="login-sidebar">
          <div>
            <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: '#fff' }}>
              <img src={logoImg} alt="Mondford Transport" style={{ height: 52, width: 'auto' }} />
              <span style={{ fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-0.02em' }}>Mondford Transport Service</span>
            </Link>
          </div>

          <div style={{ maxWidth: 480 }}>
            <h1 style={{ fontSize: '3rem', fontWeight: 700, lineHeight: 1.1, marginBottom: 24, letterSpacing: '-0.02em' }}>
              Admin<br />Control Center
            </h1>
            <p style={{ fontSize: '1.1rem', lineHeight: 1.6, opacity: 0.9, margin: 0 }}>
              Manage routes, bookings, users, and system settings for Mondford Transport.
            </p>
          </div>

          <div style={{ fontSize: '.85rem', opacity: 0.8 }}>
            &copy; {new Date().getFullYear()} Mondford Transport. All rights reserved.
          </div>
        </div>

        <div style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '40px 24px',
        }}>
          <div style={{
            width: '100%',
            maxWidth: 440,
            background: '#fff',
            borderRadius: 24,
            padding: '48px 40px',
            boxShadow: '0 20px 40px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.05)',
          }}>
            <div style={{ marginBottom: 32 }}>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#111827', margin: '0 0 8px' }}>Welcome back</h2>
              <p style={{ color: '#6b7280', fontSize: '.95rem', margin: 0 }}>
                Please enter your credentials to sign in.
              </p>
            </div>

            {error && (
              <div style={{
                padding: '12px 16px', borderRadius: 12, fontSize: '.9rem', marginBottom: 20,
                background: '#fef2f2', color: '#991b1b', border: '1px solid #fecaca',
                display: 'flex', alignItems: 'center', gap: 10,
              }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18" style={{ flexShrink: 0 }}>
                  <path d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {error}
              </div>
            )}

            {resetSent && (
              <div style={{
                padding: '12px 16px', borderRadius: 12, fontSize: '.9rem', marginBottom: 20,
                background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0',
                display: 'flex', alignItems: 'center', gap: 10,
              }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18" style={{ flexShrink: 0 }}>
                  <path d="M5 13l4 4L19 7" />
                </svg>
                Password reset link sent to your email.
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: '.9rem', fontWeight: 500, marginBottom: 8, color: '#374151' }}>Email Address</label>
                <input
                  type="email" required placeholder="name@example.com"
                  value={email} onChange={e => setEmail(e.target.value)}
                  style={{
                    width: '100%', padding: '12px 16px', borderRadius: 12, border: '1.5px solid #e5e7eb',
                    fontSize: '1rem', outline: 'none', boxSizing: 'border-box',
                    transition: 'all .2s', backgroundColor: '#f9fafb',
                  }}
                  onFocus={e => { e.target.style.borderColor = '#008f37'; e.target.style.backgroundColor = '#fff'; e.target.style.boxShadow = '0 0 0 4px rgba(0,143,55,.1)' }}
                  onBlur={e => { e.target.style.borderColor = '#e5e7eb'; e.target.style.backgroundColor = '#f9fafb'; e.target.style.boxShadow = 'none' }}
                />
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: '.9rem', fontWeight: 500, marginBottom: 8, color: '#374151' }}>Password</label>
                <input
                  type="password" required placeholder="••••••••"
                  value={password} onChange={e => setPassword(e.target.value)}
                  style={{
                    width: '100%', padding: '12px 16px', borderRadius: 12, border: '1.5px solid #e5e7eb',
                    fontSize: '1rem', outline: 'none', boxSizing: 'border-box',
                    transition: 'all .2s', backgroundColor: '#f9fafb',
                  }}
                  onFocus={e => { e.target.style.borderColor = '#008f37'; e.target.style.backgroundColor = '#fff'; e.target.style.boxShadow = '0 0 0 4px rgba(0,143,55,.1)' }}
                  onBlur={e => { e.target.style.borderColor = '#e5e7eb'; e.target.style.backgroundColor = '#f9fafb'; e.target.style.boxShadow = 'none' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={e => handleRemember(e.target.checked)}
                    style={{
                      width: 18, height: 18, cursor: 'pointer', accentColor: '#008f37',
                    }}
                  />
                  <span style={{ fontSize: '.9rem', color: '#4b5563', userSelect: 'none' }}>Remember me</span>
                </label>
                <button type="button" onClick={handleReset} style={{
                  fontSize: '.9rem', color: '#008f37', background: 'none', border: 'none',
                  cursor: 'pointer', fontWeight: 500, padding: 0,
                }}
                  onMouseEnter={e => e.currentTarget.style.textDecoration = 'underline'}
                  onMouseLeave={e => e.currentTarget.style.textDecoration = 'none'}
                >Forgot password?</button>
              </div>

              <button type="submit" disabled={loading} style={{
                width: '100%', padding: '14px 24px', border: 'none', borderRadius: 12,
                background: loading ? '#9ca3af' : '#008f37', color: '#fff',
                fontSize: '1rem', fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'all .2s',
                boxShadow: loading ? 'none' : '0 4px 12px rgba(0,143,55,.3)',
                display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10,
              }}
                onMouseEnter={e => { if (!loading) { e.currentTarget.style.background = '#007a2f'; e.currentTarget.style.transform = 'translateY(-1px)' } }}
                onMouseLeave={e => { if (!loading) { e.currentTarget.style.background = '#008f37'; e.currentTarget.style.transform = 'none' } }}
              >
                {loading ? (
                  <>
                    <svg className="spinner-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20" style={{ animation: 'spin 1s linear infinite' }}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v1m0 14v1m8-8h1M4 12H3m15.364-7.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.343l-.707-.707" />
                    </svg>
                    Signing in...
                  </>
                ) : 'Sign In'}
              </button>
            </form>

            <div style={{ textAlign: 'center', marginTop: 32, fontSize: '.9rem', color: '#6b7280' }}>
              <Link to="/org/login" style={{ color: '#6b7280', textDecoration: 'none', transition: 'color .2s' }} onMouseEnter={e => e.currentTarget.style.color = '#111827'} onMouseLeave={e => e.currentTarget.style.color = '#6b7280'}>Organization Login</Link>
              <span style={{ margin: '0 12px', color: '#d1d5db' }}>|</span>
              <Link to="/driver" style={{ color: '#6b7280', textDecoration: 'none', transition: 'color .2s' }} onMouseEnter={e => e.currentTarget.style.color = '#111827'} onMouseLeave={e => e.currentTarget.style.color = '#6b7280'}>Driver</Link>
            </div>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @media (max-width: 900px) {
          .login-sidebar {
            display: none !important;
          }
        }
      `}</style>
    </>
  )
}

export default AdminLoginPage
