import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { auth } from '../../firebase'
import { signOut, updatePassword, EmailAuthProvider, reauthenticateWithCredential, type User } from 'firebase/auth'
import {
  getOrganizationById,
  getAttendanceByStaff,
  getDriversByOrg, getHireServiceById,
  sendOrgMessage, requestLeave, getLeavesByStaff, updateEmployee,
  getEmployeesByOrg, getEmployeeConversationsByParticipant,
  createEmployeeConversation, findEmployeePeerConversation,
  getDepartmentsByOrg,
  type EmployeeData, type OrganizationData, type AttendanceData,
  type DriverData, type HireServiceData,
  type LeaveData, type EmployeeConversationData, type DepartmentData,
} from '../../services/firestore'
import { callScanQRCode } from '../../services/orgService'
import EmployeeChat from '../../components/EmployeeChat'
import { Timestamp, getDoc, doc } from 'firebase/firestore'
import { db } from '../../firebase'
import { useIdleTimeout } from '../../hooks/useIdleTimeout'
import logoImg from '../../assets/logo.png'

type Tab = 'dashboard' | 'attendance' | 'qrcode' | 'leave' | 'trip' | 'profile'

function OrgEmployeePortal() {
  const navigate = useNavigate()
  const user = auth.currentUser
  const [tab, setTab] = useState<Tab>('dashboard')
  const [emp, setEmp] = useState<(EmployeeData & { id: string }) | null>(null)
  const [org, setOrg] = useState<(OrganizationData & { id: string }) | null>(null)
  const [attendance, setAttendance] = useState<(AttendanceData & { id: string })[]>([])
  const [todayStatus, setTodayStatus] = useState<'Present' | 'Absent' | 'Late' | null>(null)
  const [loading, setLoading] = useState(true)
  const [scanning, setScanning] = useState(false)
  const [scanMsg, setScanMsg] = useState('')
  const [awaitingScan, setAwaitingScan] = useState(false)
  const scannerRef = useRef<HTMLDivElement>(null)
  const scannerInstanceRef = useRef<any>(null)

  const [drivers, setDrivers] = useState<(DriverData & { id: string })[]>([])
  const [bus, setBus] = useState<HireServiceData & { id: string } | null>(null)

  const [leaves, setLeaves] = useState<(LeaveData & { id: string })[]>([])
  const [leaveForm, setLeaveForm] = useState({ startDate: '', endDate: '', reason: '' })
  const [sendingLeave, setSendingLeave] = useState(false)
  const [leaveMsg, setLeaveMsg] = useState('')

  const [noteText, setNoteText] = useState('')
  const [sendingNote, setSendingNote] = useState(false)
  const [noteMsg, setNoteMsg] = useState('')

  const [pwMsg, setPwMsg] = useState('')
  const [showPasswordForm, setShowPasswordForm] = useState(false)

  // Chat state
  const [empConvs, setEmpConvs] = useState<(EmployeeConversationData & { id: string })[]>([])
  const [allEmployees, setAllEmployees] = useState<(EmployeeData & { id: string })[]>([])
  const [selectedConv, setSelectedConv] = useState<(EmployeeConversationData & { id: string }) | null>(null)
  const [empChatSearch, setEmpChatSearch] = useState('')
  const [departments, setDepartments] = useState<(DepartmentData & { id: string })[]>([])
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [editProfileForm, setEditProfileForm] = useState({ fullName: '', phone: '', homeAddress: '' })
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMsg, setProfileMsg] = useState('')

  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [chatOpen, setChatOpen] = useState(false)
  const totalUnread = empConvs.reduce((sum, c) => sum + ((c.unreadCounts?.[user?.uid || ''] || 0) as number), 0)
  const closeSidebarMobile = () => { if (window.innerWidth < 900) setSidebarOpen(false) }

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)')
    if (mq.matches) setSidebarOpen(false)
    const handler = (e: MediaQueryListEvent) => setSidebarOpen(!e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  useIdleTimeout(() => { signOut(auth); navigate('/') }, 3600000)

  const today = new Date().toISOString().split('T')[0]
  const monthPrefix = today.slice(0, 7)

  useEffect(() => {
    (async () => {
      if (!user?.email) { setLoading(false); return }
      const email = user.email
      try {
        const userSnap = await getDoc(doc(db, 'users', user.uid))
        const userOrgId: string | undefined = userSnap.data()?.orgId
        let foundEmp: (EmployeeData & { id: string }) | null = null
        let foundOrg: (OrganizationData & { id: string }) | null = null
        if (userOrgId) {
          foundOrg = await getOrganizationById(userOrgId)
          const emps = await getEmployeesByOrg(userOrgId)
          foundEmp = emps.find(e => e.email === email) || null
        }
        if (!foundEmp) console.warn('Employee not found for', email)
        if (foundOrg) setOrg(foundOrg)
        if (foundEmp) {
          setEmp(foundEmp)
          setEditProfileForm({ fullName: foundEmp.fullName, phone: foundEmp.phone, homeAddress: foundEmp.homeAddress || '' })
        }
        if (foundEmp) {
          const snap = await getAttendanceByStaff(foundEmp.id!, monthPrefix)
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceData & { id: string }))
          setAttendance(list)
          const rec = list.find(a => a.date === today)
          if (rec) setTodayStatus(rec.status)

          const [d, lvs] = await Promise.all([
            getDriversByOrg(foundOrg!.id!),
            getLeavesByStaff(foundEmp.id!),
          ])
          setDrivers(d)
          setLeaves(lvs.docs.map(doc => ({ id: doc.id, ...doc.data() } as LeaveData & { id: string })))

          if (d.length > 0) {
            const assignedDriver = d.find(dr => dr.assignedBus)
            if (assignedDriver?.assignedBus) {
              const b = await getHireServiceById(assignedDriver.assignedBus)
              if (b) setBus(b)
            }
          }

          const [convs, emps, deps] = await Promise.all([
            getEmployeeConversationsByParticipant(user.uid),
            foundOrg ? getEmployeesByOrg(foundOrg.id) : Promise.resolve([]),
            foundOrg ? getDepartmentsByOrg(foundOrg.id) : Promise.resolve([]),
          ])
          setEmpConvs(convs)
          setAllEmployees(emps)
          setDepartments(deps)
        }
      } catch (err) { console.error('Employee portal load error:', err) } finally { setLoading(false) }
    })()
  }, [user])

  const startScanner = async () => {
    setScanMsg('')
    setScanning(true)
    try {
      const maxQrSize = Math.min(window.innerWidth - 64, 280)
      const { Html5Qrcode } = await import('html5-qrcode')
      let el = document.getElementById('qr-scanner')
      if (!el) {
        await new Promise<void>(resolve => {
          const check = setInterval(() => {
            if (document.getElementById('qr-scanner')) {
              clearInterval(check)
              resolve()
            }
          }, 50)
          setTimeout(() => { clearInterval(check); resolve() }, 2000)
        })
      }
      const scanner = new Html5Qrcode('qr-scanner')
      scannerInstanceRef.current = scanner
      const cameraConfig = { facingMode: 'environment' }
      await scanner.start(
        cameraConfig,
        { fps: 10, qrbox: { width: maxQrSize, height: maxQrSize } },
        async (decodedText: string) => {
          await scanner.stop()
          setScanning(false)
          scannerInstanceRef.current = null
          await handleScanResult(decodedText)
        },
        () => {}
      )
    } catch (err: any) {
      const msg = err.message || ''
      if (msg.includes('NotAllowedError') || msg.includes('Permission')) {
        setScanMsg('Camera permission denied. Please allow camera access in your browser settings and try again.')
      } else if (msg.includes('NotFoundError') || msg.includes('NotReadableError')) {
        setScanMsg('Camera not available. Make sure your device has a working camera and try again.')
      } else {
        setScanMsg('Failed to start camera: ' + msg)
      }
      setScanning(false)
    }
  }

  const stopScanner = async () => {
    if (scannerInstanceRef.current) {
      try { await scannerInstanceRef.current.stop() } catch {}
      scannerInstanceRef.current = null
    }
    setScanning(false)
  }

  useEffect(() => {
    return () => { stopScanner() }
  }, [])

  const handleScanResult = async (decodedText: string) => {
    try {
      const data = JSON.parse(decodedText)
      if (!data.qrId || !data.code) {
        setScanMsg('Invalid QR code format. Tap "Check In" to try again.')
        return
      }
      if (!emp) {
        setScanMsg('Employee profile not found.')
        return
      }
      setScanMsg('Processing attendance...')
      await callScanQRCode({ qrId: data.qrId, employeeId: emp.id! })
      setTodayStatus('Present')
      setAwaitingScan(false)
      setScanMsg('✓ You have checked in successfully!')
      const snap = await getAttendanceByStaff(emp.id!, monthPrefix)
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as AttendanceData & { id: string }))
      setAttendance(list)
    } catch (err: any) {
      const eMsg = err.message || 'Failed to mark attendance.'
      if (eMsg.includes('already been used')) {
        setScanMsg('This QR code has already been used. Please get a new one from the driver.')
      } else if (eMsg.includes('already marked')) {
        setScanMsg('You have already checked in today.')
        setTodayStatus('Present')
        setAwaitingScan(false)
      } else if (eMsg.includes('different date')) {
        setScanMsg('This QR code is for a different date. Get a fresh one from the driver.')
      } else {
        setScanMsg('Failed: ' + eMsg + '. Tap "Check In" to retry.')
      }
    }
  }

  const handleStartCheckIn = () => {
    setAwaitingScan(true)
    setScanMsg('')
    setTimeout(() => startScanner(), 100)
  }

  const handleCancelCheckIn = () => {
    stopScanner()
    setAwaitingScan(false)
    setScanMsg('')
  }

  const handleRequestLeave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!emp || !leaveForm.startDate || !leaveForm.endDate || !leaveForm.reason) {
      setLeaveMsg('All fields are required.')
      return
    }
    setSendingLeave(true)
    setLeaveMsg('')
    try {
      await requestLeave({
        staffId: emp.id!,
        staffEmail: emp.email,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
        reason: leaveForm.reason,
      })
      setLeaveMsg('Leave request submitted successfully. Awaiting approval.')
      setLeaveForm({ startDate: '', endDate: '', reason: '' })
      const snap = await getLeavesByStaff(emp.id!)
      setLeaves(snap.docs.map(d => ({ id: d.id, ...d.data() } as LeaveData & { id: string })))
    } catch {
      setLeaveMsg('Failed to submit leave request.')
    } finally { setSendingLeave(false) }
  }

  const handleSendNote = async () => {
    if (!emp || !org || !noteText.trim()) {
      setNoteMsg('Please enter a message.')
      return
    }
    setSendingNote(true)
    setNoteMsg('')
    try {
      await sendOrgMessage({
        orgId: org.id!,
        employeeId: emp.id!,
        employeeName: emp.fullName,
        employeeEmail: emp.email,
        message: noteText.trim(),
      })
      setNoteMsg('Message sent to your organization admin.')
      setNoteText('')
    } catch {
      setNoteMsg('Failed to send message.')
    } finally { setSendingNote(false) }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!emp?.id) return
    setSavingProfile(true)
    setProfileMsg('')
    try {
      await updateEmployee(emp.id, editProfileForm)
      setEmp((p: any) => ({ ...p, ...editProfileForm }))
      setProfileMsg('Profile updated successfully.')
      setIsEditingProfile(false)
    } catch {
      setProfileMsg('Failed to update profile.')
    } finally { setSavingProfile(false) }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.email) { setPwMsg('No email on account.'); return }
    if (newPassword !== confirmPassword) { setPwMsg('Passwords do not match.'); return }
    if (newPassword.length < 6) { setPwMsg('Password must be at least 6 characters.'); return }
    setPwMsg('')
    setChangingPassword(true)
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
      if (err.code === 'auth/wrong-password') setPwMsg('Current password is incorrect.')
      else setPwMsg(err.message || 'Failed to change password.')
    } finally { setChangingPassword(false) }
  }

  const thisMonth = attendance.filter(a => a.date.startsWith(monthPrefix))
  const presentDays = thisMonth.filter(a => a.status === 'Present').length

  const tabs: { key: Tab; label: string }[] = [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'attendance', label: 'Attendance' },
    { key: 'qrcode', label: 'QR Scan' },
    { key: 'leave', label: 'Leave' },
    { key: 'trip', label: 'Trip Info' },
    { key: 'profile', label: 'Profile' },
  ]

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
        <div className="spinner" />
      </div>
    )
  }

  if (!emp || !org) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px' }}>
        <h2>Employee Not Found</h2>
        <p style={{ color: '#6b7280' }}>Your employee profile could not be found. Contact your organization admin.</p>
        <button onClick={() => { signOut(auth); navigate('/') }} className="admin-btn admin-btn-secondary" style={{ marginTop: 16 }}>
          Sign Out
        </button>
      </div>
    )
  }

  return (
    <div className="admin-shell emp-portal">
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-sidebar-brand">
            <img src={logoImg} alt="Mondford Transport" className="admin-sidebar-logo" />
            <div>
              <span className="admin-brand-name">{org?.name || 'Organization'}</span>
              <span className="admin-brand-sub">Code: {org?.uniqueId || '—'}</span>
            </div>
          </div>
        </div>
        <nav className="admin-sidebar-nav">
          <div className="admin-sidebar-group">
            <div className="admin-sidebar-label">Employee</div>
            {tabs.map(t => {
              const icons: Record<string, string> = {
                dashboard: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
                attendance: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
                qrcode: 'M3 7V5a2 2 0 012-2h2M3 17v2a2 2 0 002 2h2M17 3h2a2 2 0 012 2v2M17 21h2a2 2 0 002-2v-2',
                leave: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
                trip: 'M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4',
                profile: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
              }
              const labels: Record<string, string> = {
                dashboard: 'Dashboard', attendance: 'Attendance', qrcode: 'QR Scan',
                leave: 'Leave', trip: 'Trip Info', profile: 'Profile',
              }
              return (
                <button key={t.key} onClick={() => { setTab(t.key); closeSidebarMobile() }}
                  className={`admin-nav-item ${tab === t.key ? 'active' : ''}`}
                  style={{ background: 'none', border: 'none', width: '100%', textAlign: 'left', cursor: 'pointer' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="admin-nav-icon">
                    <path d={icons[t.key]} />
                  </svg>
                  <span>{labels[t.key]}</span>
                </button>
              )
            })}
          </div>
        </nav>
        <div className="admin-sidebar-footer">
          <Link to="/" className="admin-sidebar-action-link">← Back to Site</Link>
          <button onClick={() => { signOut(auth); navigate('/') }} className="admin-sidebar-action-link logout-item" style={{ background: 'none', border: 'none', cursor: 'pointer', marginTop: 8 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            Logout
          </button>
        </div>
      </aside>

      {sidebarOpen && <div className="admin-sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      <div className="admin-main-area">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button className={`admin-toggle-btn ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(o => !o)}
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}>
              <span className="menu-icon">
                <span className="menu-line menu-line-1" />
                <span className="menu-line menu-line-2" />
                <span className="menu-line menu-line-3" />
              </span>
            </button>
            <div className="admin-topbar-divider" />
            <h2 className="admin-topbar-title">
              {tab === 'dashboard' ? 'Dashboard' : tab === 'attendance' ? 'Attendance' : tab === 'qrcode' ? 'QR Scan' : tab === 'leave' ? 'Leave' : tab === 'trip' ? 'Trip Info' : tab === 'profile' ? 'Profile' : 'Chat'}
            </h2>
          </div>
          <div className="admin-topbar-right" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <EmployeeProfileDropdown user={user} emp={emp} org={org} onNavigateToProfile={() => { setTab('profile'); closeSidebarMobile() }} />
          </div>
        </header>

        <main className="admin-content">
          {tab === 'dashboard' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 24 }}>
            <div className="admin-card" style={{ textAlign: 'center', padding: '24px 16px' }}>
              <div style={{ fontSize: '2rem', fontWeight: 700, color: '#008f37' }}>{presentDays}</div>
              <div style={{ fontSize: '.85rem', color: '#6b7280', marginTop: 4 }}>Days Present This Month</div>
            </div>
            <div className="admin-card" style={{ textAlign: 'center', padding: '24px 16px' }}>
              <div style={{ fontSize: '2rem', fontWeight: 700, color: '#2563eb' }}>{thisMonth.length}</div>
              <div style={{ fontSize: '.85rem', color: '#6b7280', marginTop: 4 }}>Total Records This Month</div>
            </div>
            <div className="admin-card" style={{ textAlign: 'center', padding: '24px 16px' }}>
              <div style={{ fontSize: '2rem', fontWeight: 700, color: '#7c3aed' }}>
                {todayStatus === 'Present' ? '✓' : '—'}
              </div>
              <div style={{ fontSize: '.85rem', color: '#6b7280', marginTop: 4 }}>
                {todayStatus === 'Present' ? 'Checked In Today' : 'Not Checked In'}
              </div>
            </div>
          </div>

          <div className="admin-card">
            <h3 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Today's Status</h3>
            {todayStatus === 'Present' ? (
              <div style={{ padding: 16, background: '#d1fae5', borderRadius: 8, color: '#065f46', display: 'flex', alignItems: 'center', gap: 12 }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="m9 11 3 3L22 4" /></svg>
                <span>You have checked in for today ({today}).</span>
              </div>
            ) : (
              <div>
                <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: 12 }}>
                  You haven't checked in today. Ask the driver to show the QR code, then scan it to mark your attendance.
                </p>
                <button className="admin-btn admin-btn-primary" onClick={() => setTab('qrcode')}>
                  Go to QR Scanner
                </button>
              </div>
            )}
          </div>

          <div className="admin-card" style={{ marginTop: 16 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: '1rem' }}>Quick Info</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: '.85rem' }}>
              <div><strong>Name:</strong> {emp.fullName}</div>
              <div><strong>Employee ID:</strong> {emp.employeeId || '—'}</div>
              <div><strong>Department:</strong> {departments.find(d => d.id === emp.departmentId)?.name || emp.departmentId || '—'}</div>
              <div><strong>Shift:</strong> {emp.shiftTime || '—'}</div>
            </div>
          </div>
        </div>
      )}

      {tab === 'attendance' && (
        <div>
          <div className="admin-card" style={{ padding: 0 }}>
            {thisMonth.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
                <p>No attendance records this month.</p>
              </div>
            ) : (
              <>
                <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e6ea', fontWeight: 600, fontSize: '.9rem' }}>
                  This Month's Records ({thisMonth.length})
                </div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th style={{ width: 50 }}>#</th>
                        <th>Date</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {thisMonth.map((a, i) => (
                        <tr key={a.id}>
                          <td style={{ color: '#9ca3af', fontSize: '.85rem' }}>{i + 1}</td>
                          <td data-label="Date">{a.date}</td>
                          <td data-label="Status">
                            <span className="admin-status-badge" style={{
                              background: a.status === 'Present' ? '#d1fae5' : a.status === 'Late' ? '#fef3c7' : '#fee2e2',
                              color: a.status === 'Present' ? '#065f46' : a.status === 'Late' ? '#92400e' : '#991b1b',
                            }}>
                              {a.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'qrcode' && (
        <div>
          <div className="admin-card" style={{ padding: 24, textAlign: 'center' }}>
            {todayStatus === 'Present' ? (
              <div style={{
                padding: 20, background: '#d1fae5', borderRadius: 12, color: '#065f46',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
              }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="32" height="32">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="m9 11 3 3L22 4" />
                </svg>
                <span style={{ fontWeight: 600, fontSize: '1.05rem' }}>Checked In for Today</span>
                <span style={{ fontSize: '.85rem' }}>You have successfully checked in on {today}.</span>
              </div>
            ) : (
              <div>
                {!awaitingScan ? (
                  <div>
                    <h3 style={{ marginBottom: 8, fontSize: '1.1rem' }}>Check In for Today</h3>
                    <p style={{ color: '#6b7280', fontSize: '.9rem', marginBottom: 20, maxWidth: 360, margin: '0 auto 20px' }}>
                      Tap the button below, then scan the QR code shown on the driver's device to confirm your attendance.
                    </p>
                    <button onClick={handleStartCheckIn}
                      style={{
                        padding: '14px 40px', fontSize: '1.1rem', fontWeight: 700,
                        background: 'linear-gradient(135deg, #008f37, #006b28)',
                        color: '#fff', border: 'none', borderRadius: 12, cursor: 'pointer',
                        boxShadow: '0 4px 15px rgba(0,143,55,.3)',
                        display: 'inline-flex', alignItems: 'center', gap: 10,
                      }}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="m9 11 3 3L22 4" />
                      </svg>
                      Check In
                    </button>
                  </div>
                ) : (
                  <div>
                    {!scanning && !scanMsg && (
                      <div style={{ padding: 20, textAlign: 'center' }}>
                        <p style={{ color: '#6b7280', fontSize: '.9rem' }}>Initializing camera...</p>
                      </div>
                    )}
                    {scanning && (
                      <div>
                        <h3 style={{ marginBottom: 8, fontSize: '1.05rem', color: '#008f37' }}>
                          Scan Driver's QR Code
                        </h3>
                        <p style={{ color: '#64748b', fontSize: '.85rem', marginBottom: 16 }}>
                          Point your camera at the QR code on the driver's device
                        </p>
                        <div id="qr-scanner" ref={scannerRef} style={{
                          width: '100%', maxWidth: 360, margin: '0 auto 16px', borderRadius: 12, overflow: 'hidden',
                          minHeight: 240, background: '#f3f4f6',
                        }} />
                        <button className="admin-btn admin-btn-secondary" onClick={handleCancelCheckIn}
                          style={{ padding: '8px 24px' }}>
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            {scanMsg && !scanning && (
              <div style={{
                marginTop: 16, padding: '12px 16px', borderRadius: 8, fontSize: '.85rem',
                background: scanMsg.includes('successfully') ? '#d1fae5' : scanMsg.includes('already') || scanMsg.includes('already marked') ? '#fef3c7' : '#fee2e2',
                color: scanMsg.includes('successfully') ? '#065f46' : scanMsg.includes('already') || scanMsg.includes('already marked') ? '#92400e' : '#991b1b',
                border: `1px solid ${scanMsg.includes('successfully') ? '#a7f3d0' : scanMsg.includes('already') || scanMsg.includes('already marked') ? '#fde68a' : '#fecaca'}`,
              }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>
                  {scanMsg.includes('successfully') ? '✓ Success' : scanMsg.includes('already') ? 'ℹ Note' : '✗ Error'}
                </div>
                {scanMsg}
                {!scanMsg.includes('successfully') && !scanMsg.includes('already marked') && (
                  <div style={{ marginTop: 8 }}>
                    <button className="admin-btn admin-btn-primary" onClick={() => { setAwaitingScan(true); setScanMsg(''); setTimeout(() => startScanner(), 100) }}
                      style={{ padding: '6px 16px', fontSize: '.8rem' }}>
                      Try Again
                    </button>
                    <button className="admin-btn admin-btn-secondary" onClick={handleCancelCheckIn}
                      style={{ padding: '6px 16px', fontSize: '.8rem', marginLeft: 8 }}>
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          {!todayStatus && !awaitingScan && (
            <div style={{ padding: '12px 16px', background: '#f0fdf4', borderRadius: 8, fontSize: '.85rem', color: '#065f46', marginTop: 12 }}>
              <strong>How it works:</strong>
              <ol style={{ margin: '8px 0 0', paddingLeft: 20 }}>
                <li>Tap <strong>Check In</strong> to start</li>
                <li>Ask the driver to show the QR code on their device</li>
                <li>Point your camera at the QR code</li>
                <li>Wait for confirmation — your attendance is recorded automatically</li>
              </ol>
            </div>
          )}
        </div>
      )}

      {tab === 'leave' && (
        <div>
          <div className="admin-card" style={{ marginBottom: 20 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: '1rem' }}>Request Leave</h3>
            <form onSubmit={handleRequestLeave}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '.85rem', fontWeight: 500, marginBottom: 4, color: '#374151' }}>Start Date</label>
                  <input type="date" className="admin-input" value={leaveForm.startDate}
                    onChange={e => setLeaveForm(p => ({ ...p, startDate: e.target.value }))} required />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '.85rem', fontWeight: 500, marginBottom: 4, color: '#374151' }}>End Date</label>
                  <input type="date" className="admin-input" value={leaveForm.endDate}
                    onChange={e => setLeaveForm(p => ({ ...p, endDate: e.target.value }))} required />
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: '.85rem', fontWeight: 500, marginBottom: 4, color: '#374151' }}>Reason</label>
                <textarea className="admin-input" rows={3} value={leaveForm.reason}
                  onChange={e => setLeaveForm(p => ({ ...p, reason: e.target.value }))} required
                  placeholder="Why are you requesting leave?" />
              </div>
              <button type="submit" className="admin-btn admin-btn-primary" disabled={sendingLeave}>
                {sendingLeave ? 'Submitting...' : 'Submit Leave Request'}
              </button>
            </form>
            {leaveMsg && (
              <div style={{
                marginTop: 12, padding: '10px 14px', borderRadius: 8, fontSize: '.85rem',
                background: leaveMsg.includes('Failed') ? '#fee2e2' : '#d1fae5',
                color: leaveMsg.includes('Failed') ? '#991b1b' : '#065f46',
              }}>{leaveMsg}</div>
            )}
          </div>

          <div className="admin-card" style={{ padding: 0 }}>
            <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e6ea', fontWeight: 600, fontSize: '.9rem' }}>
              Leave History ({leaves.length})
            </div>
            {leaves.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 30, color: '#6b7280', fontSize: '.85rem' }}>
                No leave requests yet.
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Start</th>
                      <th>End</th>
                      <th>Reason</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaves.map((l, i) => (
                      <tr key={l.id}>
                        <td style={{ color: '#9ca3af', fontSize: '.85rem' }}>{i + 1}</td>
                        <td data-label="Start">{l.startDate}</td>
                        <td data-label="End">{l.endDate}</td>
                        <td data-label="Reason" style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.reason}</td>
                        <td data-label="Status">
                          <span className="admin-status-badge" style={{
                            background: l.status === 'Approved' ? '#d1fae5' : l.status === 'Rejected' ? '#fee2e2' : '#fef3c7',
                            color: l.status === 'Approved' ? '#065f46' : l.status === 'Rejected' ? '#991b1b' : '#92400e',
                          }}>{l.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'trip' && (
        <div>
          <div className="admin-card" style={{ marginBottom: 20 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: '1rem' }}>Your Trip Information</h3>
            <div style={{ display: 'grid', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ padding: 12, background: '#f9fafb', borderRadius: 8 }}>
                  <p style={{ fontSize: '.75rem', color: '#6b7280', margin: 0 }}>Shift Time</p>
                  <p style={{ fontSize: '1rem', fontWeight: 600, margin: '4px 0 0', color: '#111827' }}>{emp.shiftTime || 'Not set'}</p>
                </div>
                <div style={{ padding: 12, background: '#f9fafb', borderRadius: 8 }}>
                  <p style={{ fontSize: '.75rem', color: '#6b7280', margin: 0 }}>Pickup Address</p>
                  <p style={{ fontSize: '1rem', fontWeight: 600, margin: '4px 0 0', color: '#111827' }}>{emp.homeAddress || 'Not set'}</p>
                </div>
              </div>

              {bus ? (
                <div className="plan-card" style={{ padding: 16 }}>
                  <h4 style={{ margin: '0 0 12px', fontSize: '.9rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="1.5" width="18" height="18">
                      <path d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                    </svg>
                    Assigned Bus
                  </h4>
                  {bus.imageUrl && (
                    <img src={bus.imageUrl} alt={bus.title} style={{ width: '100%', maxHeight: 150, objectFit: 'cover', borderRadius: 8, marginBottom: 12 }} />
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: '.85rem' }}>
                    <div><strong>Model:</strong> {bus.title}</div>
                    <div><strong>Capacity:</strong> {bus.capacity} seats</div>
                  </div>
                </div>
              ) : (
                <div style={{ padding: 16, background: '#f9fafb', borderRadius: 8, textAlign: 'center', color: '#9ca3af', fontSize: '.85rem' }}>
                  No bus assigned to your organization yet.
                </div>
              )}

              {drivers.length > 0 ? (
                <div>
                  <h4 style={{ margin: '0 0 8px', fontSize: '.9rem' }}>Assigned Drivers</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {drivers.filter(d => d.isActive).map(d => (
                      <div key={d.id} style={{ padding: 12, background: '#f9fafb', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <strong>{d.fullName}</strong>
                          <span style={{ color: '#6b7280', fontSize: '.8rem', marginLeft: 8 }}>{d.licenseNumber}</span>
                        </div>
                        <div style={{ fontSize: '.85rem', color: '#6b7280' }}>
                          {d.phone}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ padding: 16, background: '#f9fafb', borderRadius: 8, textAlign: 'center', color: '#9ca3af', fontSize: '.85rem' }}>
                  No drivers assigned yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="admin-card" style={{ maxWidth: 640, overflow: 'hidden', padding: 0 }}>
            <div style={{
              background: 'linear-gradient(135deg, #008f37, #006b28)',
              padding: '32px 24px 24px', color: '#fff',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <div style={{
                  width: 64, height: 64, borderRadius: '50%', background: 'rgba(255,255,255,.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 700, fontSize: 26, border: '3px solid rgba(255,255,255,.3)',
                }}>
                  {emp.fullName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700 }}>{emp.fullName}</h2>
                  <p style={{ margin: '2px 0 0', fontSize: '.85rem', opacity: .85 }}>{emp.email}</p>
                </div>
              </div>
            </div>

            {profileMsg && (
              <div style={{
                margin: '16px 20px 0', padding: '10px 14px', borderRadius: 8, fontSize: '.85rem',
                background: profileMsg.includes('success') ? '#d1fae5' : '#fef2f2',
                color: profileMsg.includes('success') ? '#065f46' : '#991b1b',
                border: `1px solid ${profileMsg.includes('success') ? '#a7f3d0' : '#fecaca'}`,
              }}>{profileMsg}</div>
            )}

            <div style={{ padding: 20 }}>
              {!isEditingProfile ? (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                    {emp.departmentId && (
                      <span style={{ background: '#f0fdf4', color: '#008f37', padding: '4px 12px', borderRadius: 20, fontSize: '.8rem', fontWeight: 600, border: '1px solid #bbf7d0' }}>
                        {departments.find(d => d.id === emp.departmentId)?.name || emp.departmentId}
                      </span>
                    )}
                    {emp.shiftTime && (
                      <span style={{ background: '#eff6ff', color: '#2563eb', padding: '4px 12px', borderRadius: 20, fontSize: '.8rem', fontWeight: 600, border: '1px solid #bfdbfe' }}>
                        {emp.shiftTime}
                      </span>
                    )}
                    {emp.employeeId && (
                      <span style={{ background: '#f5f3ff', color: '#7c3aed', padding: '4px 12px', borderRadius: 20, fontSize: '.8rem', fontWeight: 600, border: '1px solid #ddd6fe' }}>
                        ID: {emp.employeeId}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10, borderBottom: '1px solid #f1f5f9' }}>
                      <span style={{ color: '#64748b', fontSize: '.85rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="16" height="16"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.362 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0122 16.92z" /></svg>
                        Phone
                      </span>
                      <span style={{ fontWeight: 500, fontSize: '.85rem' }}>{emp.phone}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10, borderBottom: '1px solid #f1f5f9' }}>
                      <span style={{ color: '#64748b', fontSize: '.85rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="16" height="16"><path d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                        Address
                      </span>
                      <span style={{ fontWeight: 500, fontSize: '.85rem', textAlign: 'right', maxWidth: '55%' }}>{emp.homeAddress || '—'}</span>
                    </div>
                  </div>

                  <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
                    <button className="admin-btn admin-btn-primary" onClick={() => setIsEditingProfile(true)} style={{ padding: '8px 20px', fontSize: '.85rem' }}>
                      Edit Profile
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
                  <div className="admin-form-group">
                    <label>Home Address</label>
                    <textarea className="admin-input" rows={2} value={editProfileForm.homeAddress} onChange={e => setEditProfileForm(p => ({ ...p, homeAddress: e.target.value }))} />
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="submit" className="admin-btn admin-btn-primary" disabled={savingProfile}>
                      {savingProfile ? 'Saving...' : 'Save Changes'}
                    </button>
                    <button type="button" className="admin-btn admin-btn-secondary" onClick={() => {
                      setIsEditingProfile(false)
                      setEditProfileForm({ fullName: emp.fullName, phone: emp.phone, homeAddress: emp.homeAddress || '' })
                    }}>Cancel</button>
                  </div>
                </form>
              )}
            </div>
          </div>

          <div className="admin-card" style={{ maxWidth: 640 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="18" height="18"><path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
              Security
            </h3>
            {pwMsg && (
              <div style={{
                marginBottom: 16, padding: '10px 14px', borderRadius: 8, fontSize: '.85rem',
                background: pwMsg.includes('success') ? '#d1fae5' : '#fee2e2',
                color: pwMsg.includes('success') ? '#065f46' : '#991b1b',
                border: `1px solid ${pwMsg.includes('success') ? '#a7f3d0' : '#fecaca'}`,
              }}>{pwMsg}</div>
            )}
            {!showPasswordForm ? (
              <button className="admin-btn admin-btn-secondary" onClick={() => setShowPasswordForm(true)}
                style={{ padding: '8px 20px', fontSize: '.85rem' }}>
                Change Password
              </button>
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
                  <button type="button" className="admin-btn admin-btn-secondary" onClick={() => setShowPasswordForm(false)}>Cancel</button>
                </div>
              </form>
            )}
          </div>

          <div className="admin-card" style={{ maxWidth: 640 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="18" height="18"><path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
              Send a Note to Admin
            </h3>
            <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: 12 }}>
              Report lateness, absence, or any other issue to your administrator.
            </p>
            <textarea className="admin-input" rows={3} value={noteText}
              onChange={e => setNoteText(e.target.value)} placeholder="Type your message here..." />
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
              <button className="admin-btn admin-btn-primary" onClick={handleSendNote} disabled={sendingNote || !noteText.trim()}>
                {sendingNote ? 'Sending...' : 'Send Message'}
              </button>
              {noteMsg && (
                <span style={{
                  padding: '6px 12px', borderRadius: 6, fontSize: '.8rem',
                  background: noteMsg.includes('Failed') ? '#fee2e2' : '#d1fae5',
                  color: noteMsg.includes('Failed') ? '#991b1b' : '#065f46',
                }}>{noteMsg}</span>
              )}
            </div>
          </div>
        </div>
      )}
        </main>
      </div>

      {/* Floating Chat */}
      <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 1000 }}>
        {!chatOpen ? (
          <button onClick={() => { setChatOpen(true); getEmployeeConversationsByParticipant(user!.uid).then(setEmpConvs).catch(() => {}) }}
            style={{
              width: 60, height: 60, borderRadius: '50%', border: 'none',
              background: 'linear-gradient(135deg, #008f37, #006b28)',
              color: '#fff', cursor: 'pointer', boxShadow: '0 4px 20px rgba(0,143,55,.35)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              position: 'relative', transition: 'transform .2s',
            }}
            onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.08)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="26" height="26">
              <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
            </svg>
            {totalUnread > 0 && (
              <span style={{
                position: 'absolute', top: -4, right: -4,
                background: '#ef4444', color: '#fff', borderRadius: '50%',
                minWidth: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '.7rem', fontWeight: 700, boxShadow: '0 2px 6px rgba(239,68,68,.4)',
                border: '2px solid #fff',
              }}>{totalUnread > 99 ? '99+' : totalUnread}</span>
            )}
          </button>
        ) : (
          <div style={{
            width: 380, height: 540, background: '#fff', borderRadius: 16,
            boxShadow: '0 10px 40px rgba(0,0,0,.15)', display: 'flex', flexDirection: 'column',
            overflow: 'hidden', animation: 'slideUp .25s ease-out',
          }}>
            <div style={{
              padding: '14px 18px', background: '#008f37', color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0,
            }}>
              <span style={{ fontWeight: 700, fontSize: '.95rem' }}>Messages</span>
              <button onClick={() => { setChatOpen(false); setSelectedConv(null) }}
                style={{ background: 'rgba(255,255,255,.2)', border: 'none', color: '#fff', borderRadius: 8, padding: '4px 10px', cursor: 'pointer', fontSize: '.85rem', fontWeight: 600 }}>
                Close
              </button>
            </div>

            {!selectedConv ? (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                <div style={{ padding: 10, borderBottom: '1px solid #e5e7eb' }}>
                  <input placeholder="Search colleagues..."
                    value={empChatSearch}
                    onChange={e => setEmpChatSearch(e.target.value)}
                    style={{
                      width: '100%', padding: '8px 12px', border: '1px solid #e5e7eb', borderRadius: 8,
                      fontSize: '.82rem', outline: 'none', boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div style={{ flex: 1, overflowY: 'auto' }}>
                  {empConvs.map(conv => {
                    const otherId = conv.participantIds.find(id => id !== user?.uid)
                    const otherName = otherId ? conv.participantNames[otherId] || 'User' : 'User'
                    const unread = (conv.unreadCounts?.[user?.uid || ''] || 0) as number
                    return (
                      <div key={conv.id} onClick={() => setSelectedConv(conv)}
                        style={{ padding: '11px 14px', cursor: 'pointer', borderBottom: '1px solid #f1f3f5', display: 'flex', alignItems: 'center', gap: 10, background: unread > 0 ? '#f0fdf4' : '' }}>
                        <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#008f37', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.8rem', fontWeight: 600, color: '#fff', flexShrink: 0 }}>
                          {otherName.charAt(0).toUpperCase()}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: unread > 0 ? 700 : 500, fontSize: '.82rem', color: '#1a2332' }}>{otherName}</div>
                          <div style={{ fontSize: '.72rem', color: '#9ca3af', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {conv.lastMessage || 'No messages yet'}
                          </div>
                        </div>
                        {unread > 0 && (
                          <span style={{ fontSize: '.65rem', fontWeight: 700, color: '#fff', background: '#ef4444', padding: '2px 6px', borderRadius: 10 }}>{unread}</span>
                        )}
                      </div>
                    )
                  })}
                  {allEmployees.filter(e => e.id !== emp?.id && !empConvs.some(c => c.participantIds.includes(e.id!)))
                    .filter(e => !empChatSearch || e.fullName.toLowerCase().includes(empChatSearch.toLowerCase()))
                    .map(emp2 => (
                      <div key={emp2.id} onClick={async () => {
                        if (!user) return
                        const existing = await findEmployeePeerConversation(user.uid, emp2.id!)
                        if (existing) {
                          setSelectedConv(existing)
                        } else {
                          const ref = await createEmployeeConversation({
                            orgId: org!.id,
                            participantIds: [user.uid, emp2.id!],
                            participantNames: { [user.uid]: user.email?.split('@')[0] || 'Me', [emp2.id!]: emp2.fullName },
                            participantEmails: { [user.uid]: user.email || '', [emp2.id!]: emp2.email },
                            participantRoles: { [user.uid]: 'employee', [emp2.id!]: 'employee' },
                            type: 'peer',
                          })
                          const newConv: EmployeeConversationData & { id: string } = {
                            id: ref.id, orgId: org!.id,
                            participantIds: [user.uid, emp2.id!],
                            participantNames: { [user.uid]: user.email?.split('@')[0] || 'Me', [emp2.id!]: emp2.fullName },
                            participantEmails: { [user.uid]: user.email || '', [emp2.id!]: emp2.email },
                            participantRoles: { [user.uid]: 'employee', [emp2.id!]: 'employee' },
                            type: 'peer',
                            lastMessage: '', lastMessageAt: Timestamp.now(), lastMessageBy: '',
                            unreadCounts: {}, createdAt: Timestamp.now(),
                          }
                          setEmpConvs(prev => [newConv, ...prev])
                          setSelectedConv(newConv)
                        }
                      }}
                        style={{ padding: '11px 14px', cursor: 'pointer', borderBottom: '1px solid #f1f3f5', display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.8rem', fontWeight: 600, color: '#6b7280', flexShrink: 0 }}>
                          {emp2.fullName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 500, fontSize: '.82rem', color: '#1a2332' }}>{emp2.fullName}</div>
                          <div style={{ fontSize: '.72rem', color: '#9ca3af' }}>Start chat</div>
                        </div>
                      </div>
                    ))}
                  {empConvs.length === 0 && (
                    <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af', fontSize: '.82rem' }}>
                      No conversations. Click a colleague to start chatting.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <EmployeeChat
                  conversation={selectedConv}
                  role="employee"
                  otherName={
                    (() => {
                      const otherId = selectedConv.participantIds.find(id => id !== user?.uid)
                      return otherId ? selectedConv.participantNames[otherId] || 'User' : 'User'
                    })()
                  }
                  onBack={() => { setSelectedConv(null); getEmployeeConversationsByParticipant(user!.uid).then(setEmpConvs).catch(() => {}) }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function EmployeeProfileDropdown({ user, emp, org, onNavigateToProfile }: { user: User | null; emp: (EmployeeData & { id: string }) | null; org: (OrganizationData & { id: string }) | null; onNavigateToProfile: () => void }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <div className="admin-header-profile" ref={ref}>
      <button className="admin-profile-btn" onClick={() => setOpen(o => !o)}>
        <div className="admin-profile-avatar" style={{ background: '#f0fdf4', color: '#16a34a' }}>
          {emp?.fullName?.charAt(0)?.toUpperCase() || user?.email?.charAt(0).toUpperCase() || 'E'}
        </div>
        <div className="admin-profile-info">
          <span className="admin-profile-name">{emp?.fullName || user?.email?.split('@')[0] || 'Employee'}</span>
          <span className="admin-profile-role">{org?.name || 'Employee'}</span>
        </div>
        <svg className={`admin-profile-chevron ${open ? 'open' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="admin-dropdown-menu">
          <div className="admin-dropdown-header">
            <div style={{ fontWeight: 600, fontSize: '.85rem', color: '#1e293b' }}>{emp?.fullName || user?.email?.split('@')[0]}</div>
            <div className="admin-dropdown-email">{user?.email}</div>
            {org?.uniqueId && (
              <div style={{ marginTop: 6, fontSize: '.8rem', color: '#008f37', fontWeight: 600 }}>
                Code: {org.uniqueId}
              </div>
            )}
          </div>
          <div className="admin-dropdown-divider" />
          <button className="admin-dropdown-item" onClick={() => { onNavigateToProfile(); setOpen(false) }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            My Profile
          </button>
          <button className="admin-dropdown-item" onClick={() => { signOut(auth); navigate('/'); setOpen(false) }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            Sign Out
          </button>
        </div>
      )}
    </div>
  )
}

export default OrgEmployeePortal
