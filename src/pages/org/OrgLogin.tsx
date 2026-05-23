import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import heroBg from '../../assets/hero.jpg'
import logoImg from '../../assets/logo.png'
import SEO from '../../components/SEO'
import { auth } from '../../firebase'
import { signInWithEmailAndPassword, sendPasswordResetEmail, setPersistence, browserLocalPersistence, browserSessionPersistence } from 'firebase/auth'
import { getUserRole, getOrganizationByAdmin, getEmployeeByOrgAndEmail, getOrganizationByUniqueId, logActivity, type UserRole } from '../../services/firestore'

function OrgLogin() {
  const navigate = useNavigate()
  const [orgCode, setOrgCode] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [showPw, setShowPw] = useState(false)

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
        setError('Account not found. Contact your organization admin.')
        setLoading(false)
        return
      }

      if (role === 'admin') {
        const org = await getOrganizationByAdmin(cred.user.uid)
        if (!org) {
          await auth.signOut()
          setError('No organization found for this account.')
          setLoading(false)
          return
        }
        if (org.uniqueId?.toUpperCase() !== orgCode.trim().toUpperCase()) {
          await auth.signOut()
          setError('Invalid organization code for this account.')
          setLoading(false)
          return
        }
        await logActivity({ userName: email.split('@')[0], userEmail: email, action: 'Login', details: `Organization admin login - ${org.name}` }).catch(() => {})
        navigate('/org/admin/dashboard', { replace: true })
        return
      }

      if (role === 'org_staff') {
        const org = await getOrganizationByUniqueId(orgCode.trim())
        if (!org) {
          await auth.signOut()
          setError('Invalid organization code.')
          setLoading(false)
          return
        }
        const employee = await getEmployeeByOrgAndEmail(org.id!, email)
        if (!employee) {
          await auth.signOut()
          setError('You are not registered under this organization.')
          setLoading(false)
          return
        }
        await logActivity({ userName: email.split('@')[0], userEmail: email, action: 'Login', details: `Organization staff login - ${org.name}` }).catch(() => {})
        navigate('/org/employee/dashboard', { replace: true })
        return
      }

      if (role === 'driver') {
        await auth.signOut()
        setError('Invalid portal access. Drivers should use the Driver Login page.')
        setLoading(false)
        return
      }

      await auth.signOut()
      setError('Invalid portal access. Use the admin login instead.')
    } catch (err: any) {
      const code = err.code || ''
      const msg = code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential'
        ? 'Invalid email or password. If you forgot your password, use the "Forgot password?" link below. If you never received your login credentials, ask your organization admin to resend them from the Employee page.'
        : code === 'auth/invalid-email'
          ? 'Invalid email format.'
          : code === 'auth/too-many-requests'
            ? 'Too many login attempts. Please try again later.'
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
        url: window.location.origin + '/org/login',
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
      <SEO title="Organization Login – Employee Transport Portal" description="Sign in to your organization's employee transport portal with your organization code, email, and password. Manage drivers, employees, and subscriptions." path="/org/login" />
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
              Your Organization<br />Transport Hub
            </h1>
            <p style={{ fontSize: '1.1rem', lineHeight: 1.6, opacity: 0.9, margin: 0 }}>
              Manage your employees, drivers, and transport subscriptions all in one place. Track attendance, send SMS, and more.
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
                Enter your organization code and credentials to sign in.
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
                <label style={{ display: 'block', fontSize: '.9rem', fontWeight: 500, marginBottom: 8, color: '#374151' }}>Organization Code</label>
                <input
                  type="text" required placeholder="Enter your org code"
                  value={orgCode} onChange={e => setOrgCode(e.target.value)}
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
                <div style={{ display: 'flex', borderRadius: 12, border: '1.5px solid #e5e7eb', overflow: 'hidden', transition: 'all .2s', backgroundColor: '#f9fafb' }}>
                  <input
                    type={showPw ? 'text' : 'password'} required placeholder="••••••••"
                    value={password} onChange={e => setPassword(e.target.value)}
                    style={{
                      flex: 1, padding: '12px 16px', border: 'none', fontSize: '1rem', outline: 'none',
                      backgroundColor: 'transparent', boxSizing: 'border-box',
                    }}
                    onFocus={e => { e.target.parentElement!.style.borderColor = '#008f37'; e.target.parentElement!.style.backgroundColor = '#fff'; e.target.parentElement!.style.boxShadow = '0 0 0 4px rgba(0,143,55,.1)' }}
                    onBlur={e => { e.target.parentElement!.style.borderColor = '#e5e7eb'; e.target.parentElement!.style.backgroundColor = '#f9fafb'; e.target.parentElement!.style.boxShadow = 'none' }}
                  />
                  <button type="button" onClick={() => setShowPw(o => !o)} style={{
                    padding: '0 12px', border: 'none', background: 'none', cursor: 'pointer',
                    color: '#9ca3af', fontSize: '.85rem', fontWeight: 500,
                  }}>{showPw ? 'Hide' : 'Show'}</button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '.9rem', color: '#374151', userSelect: 'none' }}>
                  <input type="checkbox" checked={rememberMe} onChange={e => setRememberMe(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: '#008f37', cursor: 'pointer' }} />
                  Remember me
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
              <Link to="/subscribe" style={{ color: '#008f37', textDecoration: 'none', fontWeight: 500 }}>Register your organization</Link>
              <span style={{ margin: '0 12px', color: '#d1d5db' }}>|</span>
              <Link to="/" style={{ color: '#6b7280', textDecoration: 'none', transition: 'color .2s' }} onMouseEnter={e => e.currentTarget.style.color = '#111827'} onMouseLeave={e => e.currentTarget.style.color = '#6b7280'}>Back to Home</Link>
            </div>

            <div style={{ textAlign: 'center', marginTop: 16, fontSize: '.85rem', color: '#9ca3af' }}>
              <span>Admin? </span>
              <Link to="/admin" style={{ color: '#6b7280', textDecoration: 'none' }} onMouseEnter={e => e.currentTarget.style.color = '#111827'} onMouseLeave={e => e.currentTarget.style.color = '#6b7280'}>Sign in here</Link>
              <span style={{ margin: '0 8px', color: '#d1d5db' }}>|</span>
              <Link to="/driver" style={{ color: '#6b7280', textDecoration: 'none' }} onMouseEnter={e => e.currentTarget.style.color = '#111827'} onMouseLeave={e => e.currentTarget.style.color = '#6b7280'}>Driver?</Link>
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

export default OrgLogin
