import { useEffect, useState } from 'react'
import { createUserWithEmailAndPassword } from 'firebase/auth'
import { auth } from '../../firebase'
import {
  getAllUsers, createUserRecord, updateUserRecord, deleteUserRecord,
  getUserActivityLogs, logActivity, snapshotToArray, getAllOrganizations,
  getAllDrivers, getHireServiceById,
  type SystemUser, type ActivityLogData, type UserRole, type DriverData
} from '../../services/firestore'
import { callCreateDriverUser, callCreateOrgAdminUser, callCreateEmployeeUser, callUpdateUserCredentials, callSyncAllDrivers, callResendDriverCredentials } from '../../services/orgService'

function UsersPage() {
  const [users, setUsers] = useState<SystemUser[]>([])
  const [orgMap, setOrgMap] = useState<Record<string, string>>({})
  const [allDrivers, setAllDrivers] = useState<(DriverData & { id: string })[]>([])
  const [busMap, setBusMap] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('all')

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<SystemUser | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserRole>('super_admin')
  const [displayName, setDisplayName] = useState('')
  const [phone, setPhone] = useState('')
  const [orgId, setOrgId] = useState('')
  const [driverId, setDriverId] = useState('')
  const [allocatedLeaveDays, setAllocatedLeaveDays] = useState(20)
  const [saving, setSaving] = useState(false)

  const [selectedUser, setSelectedUser] = useState<SystemUser | null>(null)
  const [userLogs, setUserLogs] = useState<ActivityLogData[]>([])
  const [logsLoading, setLogsLoading] = useState(false)

  const [viewingOrgId, setViewingOrgId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'admins' | 'staff' | 'drivers'>('admins')

  const fetchUsers = async () => {
    try {
      const [userData, orgData, driverData] = await Promise.all([
        getAllUsers(),
        getAllOrganizations(),
        getAllDrivers()
      ])
      
      setAllDrivers(driverData)

      const bm: Record<string, string> = {}
      await Promise.all(driverData.map(async d => {
        if (d.assignedBus && !bm[d.assignedBus]) {
          const bus = await getHireServiceById(d.assignedBus)
          if (bus) bm[bus.id!] = bus.title
        }
      }))
      setBusMap(bm)
      
      const om: Record<string, string> = {}
      orgData.forEach(o => { om[o.id] = o.name })
      setOrgMap(om)

      userData.sort((a, b) => a.role.localeCompare(b.role))
      setUsers(userData)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchUsers() }, [])



  const resetForm = () => {
    setEmail('')
    setPassword('')
    setRole('super_admin')
    setDisplayName('')
    setPhone('')
    setOrgId('')
    setDriverId('')
    setAllocatedLeaveDays(20)
    setEditing(null)
    setShowForm(false)
    setMessage('')
  }

  const handleEditInit = (u: SystemUser) => {
    setEditing(u)
    setEmail(u.email)
    setDisplayName(u.displayName || '')
    setPhone(u.phone || '')
    setRole(u.role)
    setOrgId(u.orgId || '')
    setDriverId(u.driverId || '')
    setShowForm(true)
    setMessage('')
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing && (!email || !password || password.length < 6)) {
      setMessage('Password must be at least 6 characters.')
      return
    }
    setSaving(true)
    setMessage('')

    const adminEmail = auth.currentUser?.email || ''
    const adminName = auth.currentUser?.email?.split('@')[0] || 'Admin'

    try {
      if (editing) {
        await updateUserRecord(editing.uid, {
          displayName: displayName || email.split('@')[0],
          role,
          phone: phone || '',
          orgId: orgId || '',
          driverId: driverId || '',
        })
        
        if (password) {
          await callUpdateUserCredentials({
            uid: editing.uid,
            email: editing.email,
            phone: phone || undefined,
            password,
            role
          })
        }

        await logActivity({
          userName: adminName,
          userEmail: adminEmail,
          action: 'Update User',
          details: `Updated details for ${editing.email}`,
        })
        setMessage('User updated successfully.')
        fetchUsers()
        setTimeout(resetForm, 1500)
      } else {
        if (role === 'driver') {
          await callCreateDriverUser({
            orgId: orgId || undefined,
            email,
            fullName: displayName || email.split('@')[0],
            phone: phone || undefined,
            licenseNumber: '', // Not strictly required if they are an existing driver
            password: password || undefined,
            driverId: driverId || undefined
          })
          setMessage(`Driver account created and SMS sent to ${phone || email}.`)
        } else if (role === 'admin') {
          if (!orgId) throw new Error('Organization must be selected for Admin role.')
          await callCreateOrgAdminUser({
            orgId,
            email,
            fullName: displayName || email.split('@')[0],
            phone: phone || undefined,
            password: password || undefined,
          })
          setMessage(`Organization Admin account created and SMS sent to ${phone || email}.`)
        } else if (role === 'org_staff') {
          if (!orgId) throw new Error('Organization must be selected for Staff role.')
          await callCreateEmployeeUser({
            orgId,
            email,
            fullName: displayName || email.split('@')[0],
            phone: phone || undefined,
            password: password || undefined
          })
          setMessage(`Organization Staff account created and SMS sent to ${phone || email}.`)
        } else {
          // Super Admin or unsupported role - still use client-side creation for now
          const cred = await createUserWithEmailAndPassword(auth, email, password)
          await createUserRecord({
            uid: cred.user.uid,
            email,
            role,
            displayName: displayName || email.split('@')[0],
            phone: phone || '',
            orgId: orgId || '',
            driverId: driverId || '',
            createdBy: adminEmail,
            allocatedLeaveDays: role === 'super_admin' ? allocatedLeaveDays : 0,
          })

          await logActivity({
            userName: adminName,
            userEmail: adminEmail,
            action: 'Create User',
            details: `Created ${role} account: ${email}`,
          })

          setMessage(`Super Admin created. You will be logged out automatically.`)
        }
        
        resetForm()
        fetchUsers()
      }
    } catch (err: any) {
      if (err.code === 'auth/email-already-in-use') {
        setMessage('This email is already registered.')
      } else if (err.code === 'auth/requires-recent-login') {
        setMessage('Please sign out and sign in again, then retry.')
      } else {
        setMessage(err.message || 'Failed to save user.')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (u: SystemUser) => {
    const newStatus = !(u.isActive ?? true)
    if (!window.confirm(`Are you sure you want to ${newStatus ? 'activate' : 'deactivate'} user "${u.email}"?`)) return
    try {
      await updateUserRecord(u.uid, { isActive: newStatus })
      const adminEmail = auth.currentUser?.email || ''
      const adminName = auth.currentUser?.email?.split('@')[0] || 'Admin'
      await logActivity({
        userName: adminName,
        userEmail: adminEmail,
        action: newStatus ? 'Activate User' : 'Deactivate User',
        details: `${newStatus ? 'Activated' : 'Deactivated'} user: ${u.email}`,
      })
      fetchUsers()
    } catch (err: any) {
      alert(err.message)
    }
  }

  const handleDelete = async (uid: string, userEmail: string) => {
    if (!window.confirm(`Delete user "${userEmail}"? This removes their Firestore record but not their Auth login.`)) return
    try {
      await deleteUserRecord(uid)
      const adminEmail = auth.currentUser?.email || ''
      const adminName = auth.currentUser?.email?.split('@')[0] || 'Admin'
      await logActivity({
        userName: adminName,
        userEmail: adminEmail,
        action: 'Delete User',
        details: `Deleted user: ${userEmail}`,
      })
      setUsers(prev => prev.filter(u => u.uid !== uid))
      if (selectedUser?.uid === uid) setSelectedUser(null)
    } catch (err: any) {
      alert(err.message)
    }
  }

  const viewUserActivity = async (user: SystemUser) => {
    setSelectedUser(user)
    setLogsLoading(true)
    setUserLogs([])
    try {
      const snap = await getUserActivityLogs(user.email)
      setUserLogs(snapshotToArray<ActivityLogData>(snap))
    } catch {
      setUserLogs([])
    } finally {
      setLogsLoading(false)
    }
  }

  const closeActivityModal = () => {
    setSelectedUser(null)
    setUserLogs([])
  }

  const countByRole = (role: string) => users.filter(u => u.role === role).length

  const linkedDriverIds = new Set(users.filter(u => u.driverId).map(u => u.driverId))
  const unlinkedDrivers = allDrivers.filter(d => !linkedDriverIds.has(d.id))
  const driverTotalCount = countByRole('driver') + unlinkedDrivers.length

  if (loading) {
    return <div className="admin-loading-inline"><div className="spinner" /><p>Loading users...</p></div>
  }

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">User Management</h1>
          <p className="admin-page-desc">Manage admin and staff accounts. Use the explicit actions below to edit, deactivate, or delete.</p>
        </div>
        <div className="admin-page-actions">
          <button className="admin-btn admin-btn-secondary" onClick={async () => {
            if (!confirm('Create/update auth accounts for ALL drivers in the system?')) return
            try {
              const result = await callSyncAllDrivers()
              setMessage('Sync complete! Check console for details.')
              console.log('syncAllDrivers results:', result.results)
              fetchUsers()
            } catch (err: any) {
              alert(err.message)
            }
          }} style={{ marginRight: 8 }}>
            Sync All Drivers
          </button>
          <button className="admin-btn admin-btn-primary" onClick={() => { resetForm(); setShowForm(true); }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add New User
          </button>
        </div>
      </div>

      {message && (
        <div className="admin-error-message" style={{ 
          background: message.includes('success') || message.includes('created') ? '#d1fae5' : '#fef2f2', 
          borderColor: message.includes('success') || message.includes('created') ? '#a7f3d0' : '#fecaca', 
          color: message.includes('success') || message.includes('created') ? '#065f46' : '#991b1b',
          marginBottom: '20px'
        }}>
          {message}
        </div>
      )}

      <div className="admin-filter-group" style={{ marginBottom: '24px' }}>
        <button className={`admin-filter-btn ${roleFilter === 'all' ? 'active' : ''}`} onClick={() => setRoleFilter('all')}>
          All <span className="admin-filter-count">{users.length}</span>
        </button>
        <button className={`admin-filter-btn ${roleFilter === 'super_admin' ? 'active' : ''}`} onClick={() => setRoleFilter('super_admin')}>
          Super Admin <span className="admin-filter-count">{countByRole('super_admin')}</span>
        </button>
        <button className={`admin-filter-btn ${roleFilter === 'admin' ? 'active' : ''}`} onClick={() => setRoleFilter('admin')}>
          Org Admin <span className="admin-filter-count">{countByRole('admin')}</span>
        </button>
        <button className={`admin-filter-btn ${roleFilter === 'org_staff' ? 'active' : ''}`} onClick={() => setRoleFilter('org_staff')}>
          Org Staff <span className="admin-filter-count">{countByRole('org_staff')}</span>
        </button>
        <button className={`admin-filter-btn ${roleFilter === 'driver' ? 'active' : ''}`} onClick={() => setRoleFilter('driver')}>
          Drivers <span className="admin-filter-count">{driverTotalCount}</span>
        </button>
      </div>

      <div className="admin-card">
        <div className="admin-table-wrapper" style={{ padding: '24px' }}>
          {roleFilter !== 'all' ? (
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e293b', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                {roleFilter === 'super_admin' ? '👑' : roleFilter === 'admin' ? '🏢' : roleFilter === 'org_staff' ? '👤' : '🚌'} All {roleFilter.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}s
              </h3>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Organization</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {roleFilter === 'driver' ? (
                    <>
                      {users.filter(u => u.role === 'driver').map(u => (
                        <tr key={u.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div className="user-avatar" style={{ width: '36px', height: '36px' }}>{(u.displayName || u.email).charAt(0).toUpperCase()}</div>
                              <div>
                                <div style={{ fontWeight: 600 }}>{u.displayName || u.email.split('@')[0]}</div>
                                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
                              Driver
                            </span>
                          </td>
                          <td>{u.driverId ? orgMap[allDrivers.find(d => d.id === u.driverId)?.orgId || ''] || orgMap[u.orgId || ''] || '—' : orgMap[u.orgId || ''] || '—'}</td>
                          <td>
                            <span className="admin-status-badge" style={{ background: (u.isActive ?? true) ? '#d1fae5' : '#fee2e2', color: (u.isActive ?? true) ? '#065f46' : '#991b1b' }}>
                              {(u.isActive ?? true) ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button className="admin-action-edit" onClick={() => viewUserActivity(u)}>Activity</button>
                              <button className="admin-action-edit" onClick={() => handleEditInit(u)}>Edit</button>
                              <button className="admin-action-edit" onClick={() => handleToggleActive(u)} style={{ color: (u.isActive ?? true) ? '#ea580c' : '#16a34a' }}>
                                {(u.isActive ?? true) ? 'Deactivate' : 'Activate'}
                              </button>
                              <button className="admin-action-delete" onClick={() => handleDelete(u.uid, u.email)}>Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {unlinkedDrivers.map(d => (
                        <tr key={d.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div className="user-avatar" style={{ width: '36px', height: '36px', background: '#fef3c7', color: '#92400e' }}>{d.fullName.charAt(0).toUpperCase()}</div>
                              <div>
                                <div style={{ fontWeight: 600 }}>{d.fullName}</div>
                                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{d.email}{d.licenseNumber ? ` · ${d.licenseNumber}` : ''}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#b45309' }}>
                              Driver <span style={{ color: '#d97706', fontWeight: 400 }}>(no login)</span>
                            </span>
                          </td>
                          <td>{orgMap[d.orgId || ''] || '—'}</td>
                          <td>
                            <span className="admin-status-badge" style={{ background: d.isActive ? '#d1fae5' : '#fee2e2', color: d.isActive ? '#065f46' : '#991b1b' }}>
                              {d.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button className="admin-btn admin-btn-primary" style={{ padding: '4px 12px', fontSize: '0.8rem' }} onClick={async () => {
                                try {
                                  await callResendDriverCredentials({ driverId: d.id })
                                  setMessage(`User created for ${d.fullName}. Credentials sent to ${d.phone || d.email}.`)
                                  fetchUsers()
                                } catch (err: any) {
                                  alert(err.message)
                                }
                              }}>
                                Create User
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {countByRole('driver') === 0 && unlinkedDrivers.length === 0 && (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>No drivers found.</td>
                        </tr>
                      )}
                    </>
                  ) : (
                    <>
                      {users.filter(u => u.role === roleFilter).map(u => (
                        <tr key={u.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div className="user-avatar" style={{ width: '36px', height: '36px' }}>{(u.displayName || u.email).charAt(0).toUpperCase()}</div>
                              <div>
                                <div style={{ fontWeight: 600 }}>{u.displayName || u.email.split('@')[0]}</div>
                                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: u.role === 'super_admin' ? '#991b1b' : '#475569' }}>
                              {u.role === 'super_admin' ? 'Super Admin' : u.role === 'org_staff' ? 'Staff' : u.role.charAt(0).toUpperCase() + u.role.slice(1)}
                            </span>
                          </td>
                          <td>{orgMap[u.orgId || ''] || '—'}</td>
                          <td>
                            <span className="admin-status-badge" style={{ background: (u.isActive ?? true) ? '#d1fae5' : '#fee2e2', color: (u.isActive ?? true) ? '#065f46' : '#991b1b' }}>
                              {(u.isActive ?? true) ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button className="admin-action-edit" onClick={() => viewUserActivity(u)}>Activity</button>
                              <button className="admin-action-edit" onClick={() => handleEditInit(u)}>Edit</button>
                              <button className="admin-action-edit" onClick={() => handleToggleActive(u)} style={{ color: (u.isActive ?? true) ? '#ea580c' : '#16a34a' }}>
                                {(u.isActive ?? true) ? 'Deactivate' : 'Activate'}
                              </button>
                              <button className="admin-action-delete" onClick={() => handleDelete(u.uid, u.email)}>Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {users.filter(u => u.role === roleFilter).length === 0 && (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>No users found with this role.</td>
                        </tr>
                      )}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          ) : !viewingOrgId ? (
            <>
              {/* Internal System Staff */}
              <div style={{ marginBottom: '40px' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e293b', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20"><path d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4" /></svg>
                  Internal System Staff
                </h3>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.filter(u => !u.orgId || u.role === 'super_admin').map(u => (
                      <tr key={u.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div className="user-avatar" style={{ width: '32px', height: '32px', fontSize: '0.9rem' }}>{(u.displayName || u.email).charAt(0).toUpperCase()}</div>
                            <div>
                              <div style={{ fontWeight: 600 }}>{u.displayName || u.email.split('@')[0]}</div>
                              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: u.role === 'super_admin' ? '#991b1b' : '#475569' }}>
                            {u.role === 'super_admin' ? 'Super Admin' : u.role}
                          </span>
                        </td>
                        <td>
                          <span className="admin-status-badge" style={{ background: (u.isActive ?? true) ? '#d1fae5' : '#fee2e2', color: (u.isActive ?? true) ? '#065f46' : '#991b1b', fontSize: '0.7rem' }}>
                            {(u.isActive ?? true) ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <button className="admin-action-edit" onClick={() => handleEditInit(u)}>Edit</button>
                            <button className="admin-action-delete" onClick={() => handleDelete(u.uid, u.email)}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Organizations List */}
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e293b', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20"><path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                Registered Organizations
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
                {Object.entries(orgMap).map(([id, name]) => {
                  const orgAdmins = users.filter(u => u.orgId === id && u.role === 'admin').length
                  const orgStaff = users.filter(u => u.orgId === id && u.role === 'org_staff').length
                  return (
                    <div key={id} className="admin-card" style={{ padding: '20px', cursor: 'pointer', border: '1px solid #e2e8f0', transition: 'transform 0.2s' }} onClick={() => setViewingOrgId(id)}>
                      <div style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: '12px', color: '#0f172a' }}>{name}</div>
                      <div style={{ display: 'flex', gap: '16px' }}>
                        <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                          <strong style={{ color: '#2563eb' }}>{orgAdmins}</strong> Admins
                        </div>
                        <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                          <strong style={{ color: '#059669' }}>{orgStaff}</strong> Staff
                        </div>
                      </div>
                      <div style={{ marginTop: '16px', fontSize: '0.8rem', color: '#008f37', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                        View Details <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"><path d="M9 5l7 7-7 7" /></svg>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
                <button className="admin-btn admin-btn-secondary" style={{ padding: '6px 12px' }} onClick={() => setViewingOrgId(null)}>
                  &larr; Back to Organizations
                </button>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#1e293b' }}>{orgMap[viewingOrgId]}</h2>
              </div>

              {/* Tabs */}
              <div style={{ display: 'flex', borderBottom: '2px solid #e2e8f0', marginBottom: '24px' }}>
                <button 
                  style={{ padding: '12px 24px', fontWeight: 600, background: 'none', border: 'none', borderBottom: activeTab === 'admins' ? '2px solid #008f37' : 'none', color: activeTab === 'admins' ? '#008f37' : '#64748b', cursor: 'pointer' }}
                  onClick={() => setActiveTab('admins')}
                >
                  Organization Admins ({users.filter(u => u.orgId === viewingOrgId && u.role === 'admin').length})
                </button>
                <button 
                  style={{ padding: '12px 24px', fontWeight: 600, background: 'none', border: 'none', borderBottom: activeTab === 'staff' ? '2px solid #008f37' : 'none', color: activeTab === 'staff' ? '#008f37' : '#64748b', cursor: 'pointer' }}
                  onClick={() => setActiveTab('staff')}
                >
                  Employees ({users.filter(u => u.orgId === viewingOrgId && u.role === 'org_staff').length})
                </button>
                <button 
                  style={{ padding: '12px 24px', fontWeight: 600, background: 'none', border: 'none', borderBottom: activeTab === 'drivers' ? '2px solid #008f37' : 'none', color: activeTab === 'drivers' ? '#008f37' : '#64748b', cursor: 'pointer' }}
                  onClick={() => setActiveTab('drivers' as any)}
                >
                  Drivers ({users.filter(u => u.orgId === viewingOrgId && u.role === 'driver').length + allDrivers.filter(d => d.orgId === viewingOrgId && !linkedDriverIds.has(d.id)).length})
                </button>
              </div>

              {/* Tab Content */}
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {activeTab === 'drivers' ? (
                    <>
                      {users.filter(u => u.orgId === viewingOrgId && u.role === 'driver').map(u => (
                        <tr key={u.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div className="user-avatar" style={{ width: '36px', height: '36px' }}>{(u.displayName || u.email).charAt(0).toUpperCase()}</div>
                              <div>
                                <div style={{ fontWeight: 600 }}>{u.displayName || u.email.split('@')[0]}</div>
                                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="admin-status-badge" style={{ background: (u.isActive ?? true) ? '#d1fae5' : '#fee2e2', color: (u.isActive ?? true) ? '#065f46' : '#991b1b' }}>
                              {(u.isActive ?? true) ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button className="admin-action-edit" onClick={() => viewUserActivity(u)}>Activity</button>
                              <button className="admin-action-edit" onClick={() => handleEditInit(u)}>Edit</button>
                              <button className="admin-action-edit" onClick={() => handleToggleActive(u)} style={{ color: (u.isActive ?? true) ? '#ea580c' : '#16a34a' }}>
                                {(u.isActive ?? true) ? 'Deactivate' : 'Activate'}
                              </button>
                              <button className="admin-action-delete" onClick={() => handleDelete(u.uid, u.email)}>Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {allDrivers.filter(d => d.orgId === viewingOrgId && !linkedDriverIds.has(d.id)).map(d => (
                        <tr key={d.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div className="user-avatar" style={{ width: '36px', height: '36px', background: '#fef3c7', color: '#92400e' }}>{d.fullName.charAt(0).toUpperCase()}</div>
                              <div>
                                <div style={{ fontWeight: 600 }}>{d.fullName}</div>
                                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{d.email}{d.licenseNumber ? ` · ${d.licenseNumber}` : ''}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="admin-status-badge" style={{ background: d.isActive ? '#d1fae5' : '#fee2e2', color: d.isActive ? '#065f46' : '#991b1b' }}>
                              {d.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button className="admin-btn admin-btn-primary" style={{ padding: '4px 12px', fontSize: '0.8rem' }} onClick={async () => {
                                try {
                                  await callResendDriverCredentials({ driverId: d.id })
                                  setMessage(`User created for ${d.fullName}. Credentials sent to ${d.phone || d.email}.`)
                                  fetchUsers()
                                } catch (err: any) {
                                  alert(err.message)
                                }
                              }}>
                                Create User
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {users.filter(u => u.orgId === viewingOrgId && u.role === 'driver').length === 0 && allDrivers.filter(d => d.orgId === viewingOrgId && !linkedDriverIds.has(d.id)).length === 0 && (
                        <tr>
                          <td colSpan={3} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                            No drivers found for this organization.
                          </td>
                        </tr>
                      )}
                    </>
                  ) : (
                    <>
                      {users.filter(u => u.orgId === viewingOrgId && (
                        activeTab === 'admins' ? u.role === 'admin' : 
                        u.role === 'org_staff'
                      )).map(u => (
                        <tr key={u.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div className="user-avatar" style={{ width: '36px', height: '36px' }}>{(u.displayName || u.email).charAt(0).toUpperCase()}</div>
                              <div>
                                <div style={{ fontWeight: 600 }}>{u.displayName || u.email.split('@')[0]}</div>
                                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="admin-status-badge" style={{ background: (u.isActive ?? true) ? '#d1fae5' : '#fee2e2', color: (u.isActive ?? true) ? '#065f46' : '#991b1b' }}>
                              {(u.isActive ?? true) ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <div className="admin-row-actions">
                              <button className="admin-action-edit" onClick={() => viewUserActivity(u)}>Activity</button>
                              <button className="admin-action-edit" onClick={() => handleEditInit(u)}>Edit</button>
                              <button className="admin-action-edit" onClick={() => handleToggleActive(u)} style={{ color: (u.isActive ?? true) ? '#ea580c' : '#16a34a' }}>
                                {(u.isActive ?? true) ? 'Deactivate' : 'Activate'}
                              </button>
                              <button className="admin-action-delete" onClick={() => handleDelete(u.uid, u.email)}>Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {users.filter(u => u.orgId === viewingOrgId && (
                        activeTab === 'admins' ? u.role === 'admin' : 
                        u.role === 'org_staff'
                      )).length === 0 && (
                        <tr>
                          <td colSpan={3} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                            No {activeTab === 'admins' ? 'admins' : 'employees'} found for this organization.
                          </td>
                        </tr>
                      )}
                    </>
                  )}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>

      {showForm && (
        <div className="admin-modal-overlay">
          <div className="admin-modal">
            <div className="admin-modal-header">
              <h3>{editing ? 'Edit User' : 'Create New User'}</h3>
              <button className="admin-modal-close" onClick={resetForm}>&times;</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label>Display Name</label>
                  <input type="text" className="admin-input" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="e.g. John Doe" />
                </div>
                <div className="admin-form-group">
                  <label>Email *</label>
                  <input type="email" className="admin-input" value={email} onChange={e => setEmail(e.target.value)} placeholder="user@example.com" disabled={!!editing} required />
                </div>
                <div className="admin-form-group">
                  <label>Password {editing ? '(Leave blank to keep unchanged)' : '*'}</label>
                  <input type="password" className="admin-input" value={password} onChange={e => setPassword(e.target.value)} placeholder="Min 6 characters" required={!editing} />
                </div>
                <div className="admin-form-group">
                  <label>Phone</label>
                  <input type="tel" className="admin-input" value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. 0541234567" />
                </div>
                <div className="admin-form-group">
                  <label>Role *</label>
                  <select className="admin-input" value={role} onChange={e => setRole(e.target.value as UserRole)} required>
                    <option value="super_admin">Super Admin</option>
                    <option value="admin">Organization Admin</option>
                    <option value="org_staff">Organization Staff</option>
                    <option value="driver">Driver</option>
                  </select>
                </div>
                {role === 'driver' && (
                  <div className="admin-form-group">
                    <label>Link to Driver Record</label>
                    <select className="admin-input" value={driverId} onChange={e => {
                      const dId = e.target.value
                      setDriverId(dId)
                      const d = allDrivers.find(x => x.id === dId)
                      if (d) {
                        setDisplayName(d.fullName)
                        setEmail(d.email)
                        setPhone(d.phone)
                        setOrgId(d.orgId || '')
                      }
                    }}>
                      <option value="">Select a driver</option>
                      {allDrivers.map(d => (
                        <option key={d.id} value={d.id}>
                          {d.fullName} — {d.licenseNumber}{d.assignedBus ? ` — ${busMap[d.assignedBus] || 'Bus'}` : ''}{!d.isActive ? ' (inactive)' : ''}
                        </option>
                      ))}
                    </select>
                    {driverId && (() => {
                      const d = allDrivers.find(x => x.id === driverId)
                      if (!d) return null
                      return (
                        <div style={{
                          marginTop: 8, padding: 12, borderRadius: 8, background: '#f0fdf4',
                          border: '1px solid #bbf7d0', fontSize: '.85rem',
                        }}>
                          <div style={{ fontWeight: 600, marginBottom: 8 }}>{d.fullName}</div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px', color: '#374151' }}>
                            <span><strong>Email:</strong> {d.email}</span>
                            <span><strong>Phone:</strong> {d.phone}</span>
                            <span><strong>License:</strong> {d.licenseNumber}</span>
                            <span><strong>Bus:</strong> {d.assignedBus ? busMap[d.assignedBus] || 'Assigned' : 'None'}</span>
                            <span><strong>Org:</strong> {d.orgId ? orgMap[d.orgId] || '—' : 'None'}</span>
                            <span><strong>Status:</strong> <span style={{ color: d.isActive ? '#16a34a' : '#dc2626' }}>{d.isActive ? 'Active' : 'Inactive'}</span></span>
                          </div>
                        </div>
                      )
                    })()}
                    <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>Selecting a driver pre-fills the name, email, phone, and organization.</p>
                  </div>
                )}
                {(role === 'admin' || role === 'org_staff') && (
                  <div className="admin-form-group">
                    <label>Assign to Organization *</label>
                    <select className="admin-input" value={orgId} onChange={e => setOrgId(e.target.value)} required>
                      <option value="">Select an organization</option>
                      {Object.entries(orgMap).map(([id, name]) => (
                        <option key={id} value={id}>{name}</option>
                      ))}
                    </select>
                  </div>
                )}
                {role === 'super_admin' && (
                  <div className="admin-form-group">
                    <label>Annual Leave Allocation (days)</label>
                    <input type="number" className="admin-input" value={allocatedLeaveDays} onChange={e => setAllocatedLeaveDays(Number(e.target.value))} min={1} max={60} />
                  </div>
                )}
                <div className="admin-modal-footer">
                  <button type="button" className="admin-btn admin-btn-secondary" onClick={resetForm}>Cancel</button>
                  <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : editing ? 'Update User' : 'Create User'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedUser && (
        <div className="admin-modal-overlay">
          <div className="admin-modal" style={{ maxWidth: '700px' }}>
            <div className="admin-modal-header">
              <h3>Activity Logs: {selectedUser.displayName || selectedUser.email}</h3>
              <button className="admin-modal-close" onClick={closeActivityModal}>&times;</button>
            </div>
            <div className="admin-modal-body" style={{ maxHeight: '60vh', overflowY: 'auto', padding: 0 }}>
              {logsLoading ? (
                <div className="admin-loading" style={{ padding: '2rem' }}><div className="spinner" /></div>
              ) : userLogs.length === 0 ? (
                <div className="admin-empty-state" style={{ padding: '3rem' }}>No activity logs found for this user.</div>
              ) : (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Action</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {userLogs.map((log, i) => (
                      <tr key={log.id || i}>
                        <td className="admin-cell-time" style={{ whiteSpace: 'nowrap' }}>
                          {log.date}
                          <div className="admin-cell-sub">{log.timestamp?.toDate().toLocaleTimeString()}</div>
                        </td>
                        <td>
                          <span className="admin-status-badge" style={{
                            background: log.action.toLowerCase().includes('delete') ? '#fee2e2' : log.action.toLowerCase().includes('create') ? '#d1fae5' : '#fef3c7',
                            color: log.action.toLowerCase().includes('delete') ? '#991b1b' : log.action.toLowerCase().includes('create') ? '#065f46' : '#92400e'
                          }}>
                            {log.action}
                          </span>
                        </td>
                        <td className="admin-cell-sub">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default UsersPage
