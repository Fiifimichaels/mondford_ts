import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import heroBg from '../../assets/hero.png'
import logoImg from '../../assets/logo.png'
import SEO from '../../components/SEO'
import { auth } from '../../firebase'
import { signInWithEmailAndPassword, sendPasswordResetEmail, setPersistence, browserLocalPersistence, browserSessionPersistence } from 'firebase/auth'
import { getUserRole, logActivity, type UserRole } from '../../services/firestore'

function DriverLogin() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resetSent, setResetSent] = useState(false)

  useEffect(() => {
    const savedEmail = localStorage.getItem('driver_saved_email')
    if (savedEmail) {
      setEmail(savedEmail)
      setRememberMe(true)
    }
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setResetSent(false)
    if (!email.trim() || !password) {
      setError('Email and password are required.')
      return
    }
    setLoading(true)
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence)
      const cred = await signInWithEmailAndPassword(auth, email, password)
      const role = (await getUserRole(cred.user.uid)) as UserRole | null

      if (!role) {
        await auth.signOut()
        setError('Account not found. Please contact Mondford Transport support.')
        setLoading(false)
        return
      }

      if (role === 'driver') {
        if (rememberMe) {
          localStorage.setItem('driver_saved_email', email)
        } else {
          localStorage.removeItem('driver_saved_email')
        }
        await logActivity({ userName: email.split('@')[0], userEmail: email, action: 'Login', details: 'Driver portal login' }).catch(() => {})
        navigate('/driver/portal', { replace: true })
        return
      }

      await auth.signOut()
      setError('Invalid portal access. Use the organization login for staff, or admin login.')
    } catch (err: any) {
      const msg = err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential'
        ? 'Invalid email or password.'
        : err.code === 'auth/invalid-email'
          ? 'Invalid email format.'
          : err.message || 'Login failed.'
      setError(msg)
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
        url: window.location.origin + '/driver',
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
      <SEO title="Driver Login – Transport Driver Portal" description="Sign in to the driver portal with your email and password." path="/driver" />
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        backgroundColor: '#f9fafb',
      }}>
        {/* Left Side - Image/Branding */}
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
              The Road Ahead<br />Starts Here
            </h1>
            <p style={{ fontSize: '1.1rem', lineHeight: 1.6, opacity: 0.9, margin: 0 }}>
              Access your routes, manage your schedule, and stay connected with your team through the Mondford Driver Portal.
            </p>
          </div>
          
          <div style={{ fontSize: '.85rem', opacity: 0.8 }}>
            &copy; {new Date().getFullYear()} Mondford Transport. All rights reserved.
          </div>
        </div>

        {/* Right Side - Form */}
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

            <form onSubmit={handleLogin}>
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
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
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
              <Link to="/admin" style={{ color: '#6b7280', textDecoration: 'none', transition: 'color .2s' }} onMouseEnter={e => e.currentTarget.style.color = '#111827'} onMouseLeave={e => e.currentTarget.style.color = '#6b7280'}>Admin</Link>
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

export default DriverLogin
