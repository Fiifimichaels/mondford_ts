import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { doc, setDoc } from 'firebase/firestore'
import { db } from '../../firebase'

function SeedSettingsPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('Writing settings...')

  useEffect(() => {
    const run = async () => {
      try {
        await Promise.all([
          setDoc(doc(db, 'settings', 'hubtel_payment'), {
            clientId: import.meta.env.VITE_HUBTEL_CLIENT_ID || 'r8R69rE',
            clientSecret: import.meta.env.VITE_HUBTEL_CLIENT_SECRET || '8d37ea24a4934fe59e00f6742d5d2292',
            merchantAccount: import.meta.env.VITE_HUBTEL_MERCHANT_ACCOUNT || '',
            updatedAt: new Date().toISOString(),
          }),
          setDoc(doc(db, 'settings', 'hubtel_sms'), {
            clientId: 'hhuqsqxz',
            clientSecret: 'xztbcutf',
            senderName: 'MondfordTrans',
            updatedAt: new Date().toISOString(),
          }),
          setDoc(doc(db, 'settings', 'email'), {
            host: 'smtp.gmail.com',
            port: '587',
            user: 'mondford.transport@gmail.com',
            pass: 'cnux hkkt evnx vbno',
            from: 'mondford.transport@gmail.com',
            updatedAt: new Date().toISOString(),
          }),
        ])
        setStatus('Settings saved! Redirecting...')
        setTimeout(() => navigate('/admin/dashboard/settings'), 1500)
      } catch (err: any) {
        setStatus('Error: ' + (err.message || 'Unknown error'))
      }
    }
    run()
  }, [navigate])

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', fontFamily: 'sans-serif', background: '#f9fafb' }}>
      <div style={{ textAlign: 'center', padding: 40, background: 'white', borderRadius: 16, boxShadow: '0 4px 24px rgba(0,0,0,.1)' }}>
        <h2 style={{ color: '#1a2332', marginBottom: 12 }}>Seeding Settings</h2>
        <p style={{ color: '#6b7280' }}>{status}</p>
      </div>
    </div>
  )
}

export default SeedSettingsPage
