import { useState } from 'react'
import { db } from '../../firebase'
import { collection, getDocs, writeBatch } from 'firebase/firestore'
import { logActivity } from '../../services/firestore'
import { auth } from '../../firebase'
import { callSyncAllDrivers } from '../../services/orgService'

function RoleMigrationPage() {
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<string[]>([])
  const [error, setError] = useState('')

  const runMigration = async () => {
    try {
      const snap = await getDocs(collection(db, 'users'))
      const batch = writeBatch(db)
      let count = 0
      const logs: string[] = []

      snap.forEach((userDoc) => {
        const data = userDoc.data()
        const oldRole = data.role
        let newRole = oldRole

        if (oldRole === 'admin' && !data.orgId) {
          newRole = 'super_admin'
        } else if (oldRole === 'staff') {
          newRole = 'super_admin'
        } else if (oldRole === 'org_admin') {
          newRole = 'admin'
        } else if (oldRole === 'employee') {
          newRole = 'org_staff'
        }

        if (newRole !== oldRole) {
          batch.update(userDoc.ref, { role: newRole })
          logs.push(`Updated ${data.email}: ${oldRole} -> ${newRole}`)
          count++
        }
      })

      if (count > 0) {
        await batch.commit()
        await logActivity({
          userName: auth.currentUser?.email?.split('@')[0] || 'System',
          userEmail: auth.currentUser?.email || '',
          action: 'Role Migration',
          details: `Migrated ${count} users to new role structure.`,
        })
        setResults([...logs, `Migration complete! ${count} users updated.`])
      } else {
        setResults(['No users needed migration.'])
      }
    } catch (err: any) {
      console.error(err)
      setError(err.message || 'Migration failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <h1 className="admin-page-title">Role Migration Utility</h1>
        <p className="admin-page-desc">Use this tool to migrate existing users to the new role structure.</p>
      </div>

      <div className="admin-card" style={{ padding: '2rem' }}>
        <div style={{ marginBottom: '20px', padding: '15px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#991b1b' }}>
          <strong>Warning:</strong> This action is irreversible and affects all user accounts. 
          Make sure you have backed up your data if necessary.
        </div>
        <button className="admin-btn admin-btn-primary" onClick={runMigration}
          disabled={loading}
          style={{ background: '#dc2626', marginBottom: '24px' }}
        >
          {loading ? 'Migrating...' : 'Run Role Migration'}
        </button>

        <div style={{ marginTop: '40px', borderTop: '2px solid #f1f5f9', paddingTop: '40px' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1e293b', marginBottom: '16px' }}>Driver Synchronization Tool</h2>
          <p style={{ color: '#64748b', marginBottom: '20px' }}>
            This tool scans the "drivers" collection and ensures every driver has a login account in the "users" table. 
            It also resets all driver passwords to <strong>driver123</strong> and sends them an SMS notification.
          </p>
          
          <button 
            className="admin-btn admin-btn-primary" 
            onClick={async () => {
              if (!window.confirm('This will reset passwords for ALL drivers and send them SMS notifications. Proceed?')) return
              setLoading(true)
              setError('')
              setResults([])
              try {
                const res = await callSyncAllDrivers()
                setResults(res.results)
              } catch (err: any) {
                setError(err.message || 'Driver sync failed.')
              } finally {
                setLoading(false)
              }
            }}
            disabled={loading}
            style={{ background: '#008f37' }}
          >
            {loading ? 'Syncing Drivers...' : 'Sync Drivers & Reset Passwords'}
          </button>
        </div>

        {error && <div className="admin-error-message" style={{ marginTop: '20px' }}>{error}</div>}

        {results.length > 0 && (
          <div style={{ marginTop: '30px' }}>
            <h3>Process Results:</h3>
            <div style={{ 
              background: '#f8f9fb', 
              padding: '15px', 
              borderRadius: '8px', 
              maxHeight: '400px', 
              overflowY: 'auto',
              fontFamily: 'monospace',
              fontSize: '0.85rem'
            }}>
              {results.map((res, i) => <div key={i} style={{ marginBottom: '4px' }}>{res}</div>)}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
export default RoleMigrationPage
