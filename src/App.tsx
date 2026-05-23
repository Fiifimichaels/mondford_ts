import { useState, useEffect } from 'react'
import { Routes, Route, Outlet, useLocation, Navigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from './firebase'
import { getSystemSetting, getUserRole } from './services/firestore'
import Header from './components/Header'
import Footer from './components/Footer'
import HomePage from './pages/HomePage'
import ServicesPage from './pages/ServicesPage'
import TerminalsPage from './pages/TerminalsPage'
import ContactPage from './pages/ContactPage'
import SubscribePage from './pages/SubscribePage'
import OrgLogin from './pages/org/OrgLogin'
import OrgVerifyOTP from './pages/org/OrgVerifyOTP'
import AdminLoginPage from './pages/AdminLoginPage'
import AdminLayout from './pages/admin/AdminLayout'
import Overview from './pages/admin/Overview'
import BookingsPage from './pages/admin/BookingsPage'
import RoutesPage from './pages/admin/RoutesPage'
import CitiesPage from './pages/admin/CitiesPage'
import SchedulesPage from './pages/admin/SchedulesPage'
import TerminalsAdminPage from './pages/admin/TerminalsPage'
import ContactsPage from './pages/admin/ContactsPage'
import SettingsPage from './pages/admin/SettingsPage'
import ActivityLogsPage from './pages/admin/ActivityLogsPage'
import AttendancePage from './pages/admin/AttendancePage'
import LeavesPage from './pages/admin/LeavesPage'
import LeaveApprovalsPage from './pages/admin/LeaveApprovalsPage'
import CorporateHiresPage from './pages/admin/CorporateHiresPage'
import HireServicesPage from './pages/admin/HireServicesPage'
import ReportsPage from './pages/admin/ReportsPage'
import UsersPage from './pages/admin/UsersPage'
import SmsMessagingPage from './pages/admin/SmsMessagingPage'
import AdminChatPage from './pages/admin/AdminChatPage'
import AdminDriversPage from './pages/admin/AdminDriversPage'
import SeedSettingsPage from './pages/admin/SeedSettingsPage'
import SuperAdminPage from './pages/admin/SuperAdminPage'
import RolePermissionsPage from './pages/admin/RolePermissionsPage'
import StaffProfilePage from './pages/admin/StaffProfilePage'
import OrganizationsPage from './pages/admin/OrganizationsPage'
import SubscriptionPlansPage from './pages/admin/SubscriptionPlansPage'
import SubplansPage from './pages/admin/SubplansPage'
import RoleMigrationPage from './pages/admin/RoleMigrationPage'
import MediaPage from './pages/admin/MediaPage'
import OrgLayout from './pages/org/OrgLayout'
import OrgDashboard from './pages/org/OrgDashboard'
import OrgEmployees from './pages/org/OrgEmployees'
import OrgDepartments from './pages/org/OrgDepartments'
import OrgDrivers from './pages/org/OrgDrivers'
import OrgSubscription from './pages/org/OrgSubscription'
import OrgSms from './pages/org/OrgSms'
import OrgAttendance from './pages/org/OrgAttendance'
import OrgLeaveApprovals from './pages/org/OrgLeaveApprovals'
import OrgMessages from './pages/org/OrgMessages'
import OrgAdminChat from './pages/org/OrgAdminChat'
import OrgEmployeeChatPage from './pages/org/OrgEmployeeChatPage'
import OrgVehicleReports from './pages/org/OrgVehicleReports'
import OrgPaymentSuccess from './pages/org/OrgPaymentSuccess'
import OrgProfilePage from './pages/org/OrgProfilePage'
import OrgEmployeePortal from './pages/org/OrgEmployeePortal'
import DriverLogin from './pages/driver/DriverLogin'
import DriverPortal from './pages/driver/DriverPortal'
import DriverDashboard from './components/driver/DriverDashboard'
import DriverEmployees from './components/driver/DriverEmployees'
import DriverQRCode from './components/driver/DriverQRCode'
import DriverBoard from './components/driver/DriverBoard'
import DriverVehicle from './components/driver/DriverVehicle'
import DriverProfile from './components/driver/DriverProfile'
import FloatingContact from './components/FloatingContact'
import ErrorBoundary from './components/ErrorBoundary'
import './App.css'

function PublicLayout() {
  return (
    <div className="app">
      <Header />
      <main className="main-content">
        <Outlet />
      </main>
      <Footer />
      <FloatingContact />
    </div>
  )
}

function MaintenanceGuard() {
  const [checking, setChecking] = useState(true)
  const [blocked, setBlocked] = useState(false)
  const [message, setMessage] = useState('')
  const location = useLocation()

  useEffect(() => {
    let cancelled = false
    const check = async () => {
      try {
        const settings = await getSystemSetting('maintenance') as any
        if (cancelled) return
        if (!settings?.maintenanceMode) {
          setBlocked(false)
          setChecking(false)
          return
        }
        setMessage(settings.maintenanceMessage || 'We are currently undergoing maintenance. Please check back shortly.')

        const user = await new Promise<any>((resolve) => {
          const unsub = onAuthStateChanged(auth, u => { unsub(); resolve(u) })
        })
        if (cancelled) return

        if (user) {
          const role = await getUserRole(user.uid).catch(() => null)
          if (cancelled) return
          if (role === 'super_admin' || role === 'admin') {
            setBlocked(false)
            setChecking(false)
            return
          }
        }
        setBlocked(true)
      } catch {
        setBlocked(false)
      } finally {
        if (!cancelled) setChecking(false)
      }
    }
    check()
    return () => { cancelled = true }
  }, [location.pathname])

  if (checking) return <div className="admin-loading"><div className="spinner" /><p>Loading...</p></div>
  if (blocked) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', background: 'linear-gradient(135deg, #f8fafc, #e2e8f0)',
        padding: 24, textAlign: 'center',
      }}>
        <div style={{ width: 80, height: 80, borderRadius: 20, background: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 32 }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" width="40" height="40">
            <path d="M12 9v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#1e293b', marginBottom: 12 }}>Under Maintenance</h1>
        <p style={{ fontSize: '1.1rem', color: '#64748b', maxWidth: 480, lineHeight: 1.6, marginBottom: 32 }}>
          {message}
        </p>
        <div style={{ display: 'flex', gap: 8, marginBottom: 32 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#dc2626', animation: 'pulse 1.5s infinite' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#dc2626', animation: 'pulse 1.5s infinite 0.3s' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#dc2626', animation: 'pulse 1.5s infinite 0.6s' }} />
        </div>
        <p style={{ fontSize: '.85rem', color: '#94a3b8' }}>
          Admins: sign in at <a href="/admin" style={{ color: '#008f37' }}>/admin</a> to disable maintenance mode.
        </p>
        <style>{`@keyframes pulse { 0%, 100% { opacity:0.4; transform:scale(0.8); } 50% { opacity:1; transform:scale(1.2); } }`}</style>
      </div>
    )
  }
  return <Outlet />
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    document.querySelector('.admin-content')?.scrollTo(0, 0)
    document.querySelector('.main-content')?.scrollTo(0, 0)
  }, [pathname])
  return null
}

function HideSplash() {
  useEffect(() => {
    const splash = document.getElementById('splash')
    if (splash) splash.classList.add('hide')
  }, [])
  return null
}

function App() {
  return (
    <>
      <ScrollToTop />
      <HideSplash />
      <Routes>
      <Route path="/admin/seed-settings" element={<SeedSettingsPage />} />
      <Route path="/admin" element={<AdminLoginPage />} />
      <Route path="/login" element={<AdminLoginPage />} />
      <Route path="/admin/dashboard" element={<AdminLayout />}>
        <Route index element={<Overview />} />
        <Route path="bookings" element={<BookingsPage />} />
        <Route path="routes" element={<RoutesPage />} />
        <Route path="cities" element={<CitiesPage />} />
        <Route path="schedules" element={<SchedulesPage />} />
        <Route path="terminals" element={<TerminalsAdminPage />} />
        <Route path="contacts" element={<ContactsPage />} />
        <Route path="media" element={<MediaPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="activity" element={<ActivityLogsPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="leaves" element={<LeavesPage />} />
        <Route path="leave-approvals" element={<LeaveApprovalsPage />} />
        <Route path="corporate-hires" element={<CorporateHiresPage />} />
        <Route path="organizations" element={<ErrorBoundary><OrganizationsPage /></ErrorBoundary>} />
        <Route path="subscription-plans" element={<SubscriptionPlansPage />} />
        <Route path="subplans" element={<SubplansPage />} />
        <Route path="hire-services" element={<HireServicesPage />} />
        <Route path="buses" element={<HireServicesPage />} />
        <Route path="drivers" element={<AdminDriversPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="sms" element={<SmsMessagingPage />} />
        <Route path="chats" element={<ErrorBoundary><AdminChatPage /></ErrorBoundary>} />
        <Route path="super-admin" element={<SuperAdminPage />} />
        <Route path="roles" element={<RolePermissionsPage />} />
        <Route path="role-migration" element={<RoleMigrationPage />} />
        <Route path="profile" element={<StaffProfilePage />} />
      </Route>
      <Route path="/org/verify-otp" element={<OrgVerifyOTP />} />
      <Route path="/org/payment-success" element={<OrgPaymentSuccess />} />
      <Route path="/org" element={<OrgLayout />}>
        <Route index element={<OrgDashboard />} />
        <Route path="admin/dashboard" element={<OrgDashboard />} />
        <Route path="admin/employees" element={<OrgEmployees />} />
        <Route path="admin/departments" element={<OrgDepartments />} />
        <Route path="admin/drivers" element={<OrgDrivers />} />
        <Route path="admin/subscription" element={<OrgSubscription />} />
        <Route path="admin/sms" element={<OrgSms />} />
        <Route path="admin/attendance" element={<OrgAttendance />} />
        <Route path="admin/leave-approvals" element={<OrgLeaveApprovals />} />
        <Route path="admin/messages" element={<OrgMessages />} />
        <Route path="admin/support-chat" element={<OrgAdminChat />} />
        <Route path="admin/employee-chat" element={<OrgEmployeeChatPage />} />
        <Route path="admin/vehicle-reports" element={<OrgVehicleReports />} />
        <Route path="admin/profile" element={<OrgProfilePage />} />
        <Route path="employee/*" element={<OrgEmployeePortal />} />
      </Route>
      <Route path="/driver" element={<DriverLogin />} />
      <Route path="/driver/portal" element={<DriverPortal />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DriverDashboard />} />
        <Route path="employees" element={<DriverEmployees />} />
        <Route path="qrcode" element={<DriverQRCode />} />
        <Route path="board" element={<DriverBoard />} />
        <Route path="vehicle" element={<DriverVehicle />} />
        <Route path="profile" element={<DriverProfile />} />
      </Route>
      <Route path="/org/login" element={<OrgLogin />} />
      <Route element={<MaintenanceGuard />}>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/terminals" element={<TerminalsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/subscribe" element={<SubscribePage />} />
        </Route>
      </Route>
    </Routes>
    </>
  )
}

export default App
