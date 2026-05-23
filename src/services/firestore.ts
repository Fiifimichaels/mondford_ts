import { db } from '../firebase'
import {
  collection, addDoc, getDocs, query, where, Timestamp,
  doc, getDoc, updateDoc, orderBy, setDoc, deleteDoc, limit,
  increment, arrayUnion, arrayRemove, deleteField, onSnapshot,
  type DocumentData, type QuerySnapshot
} from 'firebase/firestore'

function cleanUndefined<T extends Record<string, any>>(obj: T): T {
  const clean: any = {}
  Object.entries(obj).forEach(([key, val]) => {
    if (val !== undefined) {
      clean[key] = val
    }
  })
  return clean
}


/* ─── Bookings ─── */
export interface BookingData {
  from: string
  to: string
  date: string
  passengerName: string
  email: string
  phone: string
  routeId?: string
  departureTime?: string
  arrivalTime?: string
  price?: number
  seatNumber?: string
  paymentStatus?: 'pending' | 'paid' | 'unpaid' | 'failed'
  status: 'pending' | 'confirmed' | 'cancelled'
}

export async function createBooking(data: BookingData) {
  return addDoc(collection(db, 'bookings'), {
    ...data,
    createdAt: Timestamp.now(),
  })
}

export async function getBookingsByEmail(email: string) {
  const q = query(collection(db, 'bookings'), where('email', '==', email))
  return getDocs(q)
}

export async function getBookingsByRouteAndDate(routeId: string, date: string) {
  const q = query(
    collection(db, 'bookings'),
    where('routeId', '==', routeId),
    where('date', '==', date),
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as BookingData & { id: string }))
}

/* ─── Routes ─── */
export interface RouteData {
  id?: string
  from: string
  to: string
  departureTime: string
  arrivalTime: string
  price: number
  busType: string
  availableSeats: number
  operatingDays: string[]
  samePrice?: boolean
  returnDepartureTime?: string
  returnArrivalTime?: string
  returnOperatingDays?: string[]
  isReturn?: boolean
  originalRouteId?: string
}

export async function getRoutes(from?: string, to?: string, _date?: string) {
  const constraints: any[] = []
  if (from) constraints.push(where('from', '==', from))
  if (to) constraints.push(where('to', '==', to))

  const q = constraints.length
    ? query(collection(db, 'routes'), ...constraints)
    : collection(db, 'routes')

  return getDocs(q)
}

export function snapshotToArray<T>(snapshot: QuerySnapshot<DocumentData>): (T & { id: string })[] {
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as T & { id: string }))
}

/* ─── Terminals ─── */
export interface TerminalData {
  id?: string
  name: string
  city: string
  address: string
  phone: string
  isActive?: boolean
}

export async function getTerminals() {
  return getDocs(collection(db, 'terminals'))
}

/* ─── Schedules ─── */
export interface ScheduleData {
  id?: string
  routeId: string
  from: string
  to: string
  date: string
  departureTime: string
  arrivalTime: string
  availableSeats: number
}

export async function getSchedulesByRoute(routeId: string, date?: string) {
  const constraints: any[] = [where('routeId', '==', routeId)]
  if (date) constraints.push(where('date', '==', date))
  return getDocs(query(collection(db, 'schedules'), ...constraints))
}

/* ─── Contacts ─── */
export interface ContactData {
  name: string
  email: string
  phone: string
  subject: string
  message: string
}

export async function createContact(data: ContactData) {
  return addDoc(collection(db, 'contacts'), {
    ...data,
    createdAt: Timestamp.now(),
  })
}

/* ─── Users & Roles ─── */
export type UserRole = 'super_admin' | 'admin' | 'org_staff' | 'driver' | 'fleet_manager'

export interface UserData {
  role: UserRole
  email: string
  displayName?: string
  orgId?: string
}

export async function getUserRole(uid: string): Promise<UserRole | null> {
  const userDoc = await getDoc(doc(db, 'users', uid))
  if (userDoc.exists()) {
    return userDoc.data().role as UserRole
  }
  return null
}

export async function getUidByEmail(email: string): Promise<string | null> {
  const q = query(collection(db, 'users'), where('email', '==', email), limit(1))
  const snap = await getDocs(q)
  return snap.empty ? null : snap.docs[0].id
}

/* ─── Attendance ─── */
export interface AttendanceData {
  id?: string
  staffId: string
  staffEmail: string
  staffName?: string
  staffPhone?: string
  staffAddress?: string
  orgId?: string
  date: string
  status: 'Present' | 'Absent' | 'Late'
  markedAt: Timestamp
  scannedViaQr?: boolean
  markedViaQR?: boolean
  qrCodeId?: string
  driverId?: string
}

export async function markAttendance(data: Omit<AttendanceData, 'id' | 'markedAt'>) {
  return addDoc(collection(db, 'attendance'), {
    ...data,
    markedAt: Timestamp.now()
  })
}

export async function getAllAttendance(monthPrefix: string) {
  const start = `${monthPrefix}-01`
  const end = `${monthPrefix}-31`
  const q = query(
    collection(db, 'attendance'),
    where('date', '>=', start),
    where('date', '<=', end),
    orderBy('date', 'desc')
  )
  return getDocs(q)
}

export async function getAttendanceByOrg(orgId: string, monthPrefix: string) {
  const start = `${monthPrefix}-01`
  const end = `${monthPrefix}-31`
  const q = query(
    collection(db, 'attendance'),
    where('orgId', '==', orgId),
    where('date', '>=', start),
    where('date', '<=', end),
    orderBy('date', 'desc')
  )
  return getDocs(q)
}

export async function getAttendanceByStaff(staffId: string, monthPrefix: string) {
  // Assuming date is stored as YYYY-MM-DD
  // We can filter where date starts with YYYY-MM by using >= and < string comparisons
  const start = `${monthPrefix}-01`
  const end = `${monthPrefix}-31`
  
  const q = query(
    collection(db, 'attendance'),
    where('staffId', '==', staffId),
    where('date', '>=', start),
    where('date', '<=', end),
    orderBy('date', 'desc')
  )
  return getDocs(q)
}

/* ─── Leaves ─── */
export interface LeaveData {
  id?: string
  staffId: string
  staffEmail: string
  startDate: string
  endDate: string
  reason: string
  status: 'Pending' | 'Approved' | 'Rejected'
  createdAt: Timestamp
}

export async function requestLeave(data: Omit<LeaveData, 'id' | 'status' | 'createdAt'>) {
  return addDoc(collection(db, 'leaves'), {
    ...data,
    status: 'Pending',
    createdAt: Timestamp.now()
  })
}

export async function getLeavesByStaff(staffId: string) {
  const q = query(
    collection(db, 'leaves'),
    where('staffId', '==', staffId),
    orderBy('createdAt', 'desc')
  )
  return getDocs(q)
}

export async function getAllPendingLeaves() {
  const q = query(
    collection(db, 'leaves'),
    where('status', '==', 'Pending'),
    orderBy('createdAt', 'desc')
  )
  return getDocs(q)
}

export async function updateLeaveStatus(leaveId: string, status: 'Approved' | 'Rejected') {
  const leaveRef = doc(db, 'leaves', leaveId)
  return updateDoc(leaveRef, { status })
}

/* ─── Corporate Hires ─── */
export interface CorporateHireData {
  id?: string
  companyName: string
  contactPerson: string
  email: string
  phone: string
  dateNeeded: string
  busesNeeded: number
  requirements: string
  status: 'Pending' | 'Contacted' | 'Completed' | 'Cancelled'
  createdAt: Timestamp
}

export async function createCorporateHire(data: Omit<CorporateHireData, 'id' | 'status' | 'createdAt'>) {
  return addDoc(collection(db, 'corporate_hires'), {
    ...data,
    status: 'Pending',
    createdAt: Timestamp.now()
  })
}

export async function getCorporateHires() {
  const q = query(collection(db, 'corporate_hires'), orderBy('createdAt', 'desc'))
  return getDocs(q)
}

export async function updateCorporateHireStatus(hireId: string, status: 'Pending' | 'Contacted' | 'Completed' | 'Cancelled') {
  const ref = doc(db, 'corporate_hires', hireId)
  return updateDoc(ref, { status })
}

/* ─── Reports ─── */
// Fetches all documents from a collection to be filtered in memory by date
export async function getCollectionDocs(collectionName: string) {
  return getDocs(collection(db, collectionName))
}

/* ─── Cities CRUD ─── */
export interface CityData {
  id?: string
  name: string
}

export async function getCities() {
  return getDocs(collection(db, 'cities'))
}

export async function addCity(name: string) {
  return addDoc(collection(db, 'cities'), { name, createdAt: Timestamp.now() })
}

export async function updateCity(id: string, name: string) {
  return updateDoc(doc(db, 'cities', id), { name })
}

export async function deleteCity(id: string) {
  return deleteDoc(doc(db, 'cities', id))
}

/* ─── Terminals CRUD ─── */
export interface TerminalServiceData {
  id?: string
  name: string
  city: string
  address: string
  phone: string
}

export async function addTerminal(data: Omit<TerminalServiceData, 'id'>) {
  return addDoc(collection(db, 'terminals'), { ...data, createdAt: Timestamp.now() })
}

export async function updateTerminal(id: string, data: Partial<TerminalServiceData>) {
  return updateDoc(doc(db, 'terminals', id), data)
}

export async function deleteTerminal(id: string) {
  return deleteDoc(doc(db, 'terminals', id))
}

/* ─── Schedules CRUD ─── */
export async function addSchedule(data: {
  routeId: string; from: string; to: string; date: string;
  departureTime: string; arrivalTime: string; availableSeats: number
}) {
  return addDoc(collection(db, 'schedules'), { ...data, createdAt: Timestamp.now() })
}

export async function deleteSchedule(id: string) {
  return deleteDoc(doc(db, 'schedules', id))
}

/* ─── Activity Logs ─── */
export interface ActivityLogData {
  id?: string
  userName: string
  userEmail: string
  action: string
  details: string
  timestamp: Timestamp
  date: string
}

export async function logActivity(data: {
  userName: string
  userEmail: string
  action: string
  details: string
}) {
  const now = Timestamp.now()
  const dateStr = now.toDate().toISOString().split('T')[0]
  return addDoc(collection(db, 'activity_logs'), {
    ...data,
    timestamp: now,
    date: dateStr,
  })
}

export async function getActivityLogs(limitCount = 100) {
  const q = query(collection(db, 'activity_logs'), orderBy('timestamp', 'desc'), limit(limitCount))
  return getDocs(q)
}

/* ─── User Management ─── */
export interface SystemUser {
  id?: string
  uid: string
  email: string
  role: UserRole
  displayName?: string
  phone?: string
  isActive?: boolean
  orgId?: string
  driverId?: string
  createdAt: Timestamp
  createdBy: string
}

export async function createUserRecord(data: {
  uid: string
  email: string
  role: UserRole
  displayName?: string
  phone?: string
  createdBy: string
  orgId?: string
  driverId?: string
  allocatedLeaveDays?: number
}) {
  const clean = cleanUndefined({
    ...data,
    isActive: true,
    forcePasswordChange: true,
    createdAt: Timestamp.now(),
  })
  await setDoc(doc(db, 'users', data.uid), clean)
  if (data.role === 'super_admin') {
    await initLeaveBalance(data.uid, data.email, data.allocatedLeaveDays || 20)
  }
}

export async function getAllUsers() {
  const snap = await getDocs(collection(db, 'users'))
  return snap.docs.map(d => ({ id: d.id, isActive: true, ...d.data() } as SystemUser))
}

export async function updateUserRole(uid: string, role: UserRole) {
  return updateDoc(doc(db, 'users', uid), { role })
}

export async function updateUserRecord(uid: string, data: Partial<SystemUser>) {
  return updateDoc(doc(db, 'users', uid), data)
}

export async function deleteUserRecord(uid: string) {
  return deleteDoc(doc(db, 'users', uid))
}

export async function getUserActivityLogs(userEmail: string, limitCount = 50) {
  const q = query(
    collection(db, 'activity_logs'),
    where('userEmail', '==', userEmail),
    orderBy('timestamp', 'desc'),
    limit(limitCount)
  )
  return getDocs(q)
}

/* ─── System Settings ─── */
export interface SystemSettingsData {
  maintenanceMode: boolean
  maintenanceMessage: string
  updatedAt: Timestamp
  updatedBy: string
}

export interface ContactSettings {
  phones: string[]
  emails: string[]
  whatsapp: string
}

const DEFAULT_CONTACT: ContactSettings = {
  phones: ['+233243762748'],
  emails: ['info@mondfordtransport.com'],
  whatsapp: '+233243762748',
}

export async function getContactSettings(): Promise<ContactSettings> {
  const snap = await getDoc(doc(db, 'settings', 'contact'))
  if (!snap.exists()) return DEFAULT_CONTACT
  const d = snap.data()
  return {
    phones: Array.isArray(d.phones) && d.phones.length > 0 ? d.phones : DEFAULT_CONTACT.phones,
    emails: Array.isArray(d.emails) && d.emails.length > 0 ? d.emails : DEFAULT_CONTACT.emails,
    whatsapp: d.whatsapp || DEFAULT_CONTACT.whatsapp,
  }
}

export async function saveContactSettings(data: ContactSettings) {
  return setDoc(doc(db, 'settings', 'contact'), { ...data, updatedAt: new Date().toISOString() })
}

export interface SocialLink {
  platform: string
  url: string
  icon: string
  active: boolean
  order: number
}

const DEFAULT_SOCIAL_LINKS: SocialLink[] = [
  { platform: 'Facebook', url: '#', icon: 'facebook', active: true, order: 0 },
  { platform: 'Instagram', url: '#', icon: 'instagram', active: true, order: 1 },
  { platform: 'Twitter', url: '#', icon: 'twitter', active: true, order: 2 },
  { platform: 'TikTok', url: '#', icon: 'tiktok', active: true, order: 3 },
]

export async function getSocialLinks(): Promise<SocialLink[]> {
  const snap = await getDoc(doc(db, 'settings', 'social_links'))
  if (!snap.exists()) return DEFAULT_SOCIAL_LINKS
  const d = snap.data()
  return Array.isArray(d.links) ? d.links : DEFAULT_SOCIAL_LINKS
}

export async function saveSocialLinks(links: SocialLink[]) {
  return setDoc(doc(db, 'settings', 'social_links'), { links, updatedAt: new Date().toISOString() })
}

export async function getSystemSetting(id: string) {
  const snap = await getDoc(doc(db, 'settings', id))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export async function updateSystemSetting(id: string, data: Record<string, unknown>) {
  return updateDoc(doc(db, 'settings', id), data)
}

export async function getSystemAuditStats() {
  const [userSnap, orgSnap, bookingSnap, logSnap] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'organizations')),
    getDocs(collection(db, 'bookings')),
    getDocs(query(collection(db, 'activity_logs'), orderBy('timestamp', 'desc'), limit(500))),
  ])
  return {
    totalUsers: userSnap.size,
    orgAdmins: userSnap.docs.filter(d => d.data().role === 'admin').length,
    orgStaff: userSnap.docs.filter(d => d.data().role === 'org_staff').length,
    superAdmins: userSnap.docs.filter(d => d.data().role === 'super_admin').length,
    organizations: orgSnap.size,
    bookings: bookingSnap.size,
    recentLogs: logSnap.docs.map(d => ({ id: d.id, ...d.data() } as ActivityLogData & { id: string })),
  }
}

/* ─── Role Permissions ─── */
export type SystemPermission =
  | 'manage_users'
  | 'manage_bookings'
  | 'manage_routes'
  | 'manage_schedules'
  | 'manage_organizations'
  | 'manage_subscriptions'
  | 'manage_buses'
  | 'manage_drivers'
  | 'manage_cities'
  | 'manage_terminals'
  | 'manage_sms'
  | 'manage_contacts'
  | 'manage_reports'
  | 'manage_settings'
  | 'manage_leaves'
  | 'manage_attendance'
  | 'manage_roles'
  | 'view_activity_logs'
  | 'manage_corporate_hires'

export interface RolePermissionData {
  role: UserRole
  permissions: SystemPermission[]
  updatedAt: Timestamp
}

const defaultPermissions: Record<string, SystemPermission[]> = {
  super_admin: [
    'manage_users', 'manage_bookings', 'manage_routes', 'manage_schedules',
    'manage_organizations', 'manage_subscriptions', 'manage_buses', 'manage_drivers',
    'manage_cities', 'manage_terminals', 'manage_sms', 'manage_contacts',
    'manage_reports', 'manage_settings', 'manage_leaves', 'manage_attendance',
    'manage_roles', 'view_activity_logs', 'manage_corporate_hires',
  ],
  admin: [
    'manage_users', 'manage_bookings', 'manage_routes', 'manage_schedules',
    'manage_organizations', 'manage_subscriptions', 'manage_buses', 'manage_drivers',
    'manage_cities', 'manage_terminals', 'manage_sms', 'manage_contacts',
    'manage_reports', 'manage_settings', 'manage_leaves', 'manage_attendance',
    'view_activity_logs', 'manage_corporate_hires',
  ],
  staff: [
    'manage_leaves', 'manage_attendance', 'manage_sms',
  ],
}

export async function getRolePermissions(role: UserRole): Promise<SystemPermission[]> {
  const snap = await getDoc(doc(db, 'settings', `role_${role}`))
  if (snap.exists()) {
    const data = snap.data() as RolePermissionData
    return data.permissions || defaultPermissions[role] || []
  }
  return defaultPermissions[role] || []
}

export async function setRolePermissions(role: UserRole, permissions: SystemPermission[]) {
  return setDoc(doc(db, 'settings', `role_${role}`), {
    role,
    permissions,
    updatedAt: Timestamp.now(),
  })
}

export async function getAllRolePermissions() {
  const results: Record<string, SystemPermission[]> = {}
  for (const role of ['super_admin', 'admin']) {
    results[role] = await getRolePermissions(role as UserRole)
  }
  return results
}

/* ─── Force Password Change ─── */
export async function checkForcePasswordChange(uid: string): Promise<boolean> {
  const snap = await getDoc(doc(db, 'users', uid))
  if (snap.exists()) {
    return snap.data().forcePasswordChange === true
  }
  return false
}

export async function clearForcePasswordChange(uid: string) {
  return updateDoc(doc(db, 'users', uid), { forcePasswordChange: false })
}

/* ─── Leave Balance ─── */
export interface LeaveBalanceData {
  uid: string
  email: string
  allocatedDays: number
  usedDays: number
  year: number
}

export async function getLeaveBalance(uid: string): Promise<LeaveBalanceData | null> {
  const year = new Date().getFullYear()
  const q = query(
    collection(db, 'leave_balances'),
    where('uid', '==', uid),
    where('year', '==', year),
    limit(1)
  )
  const snap = await getDocs(q)
  if (!snap.empty) {
    return { id: snap.docs[0].id, ...snap.docs[0].data() } as LeaveBalanceData & { id: string }
  }
  return null
}

export async function initLeaveBalance(uid: string, email: string, allocatedDays = 20) {
  const year = new Date().getFullYear()
  return addDoc(collection(db, 'leave_balances'), {
    uid,
    email,
    allocatedDays,
    usedDays: 0,
    year,
  })
}

export async function updateLeaveBalance(uid: string, usedDays: number) {
  const year = new Date().getFullYear()
  const q = query(
    collection(db, 'leave_balances'),
    where('uid', '==', uid),
    where('year', '==', year),
    limit(1)
  )
  const snap = await getDocs(q)
  if (!snap.empty) {
    return updateDoc(doc(db, 'leave_balances', snap.docs[0].id), { usedDays })
  }
}

export async function recalculateLeaveBalance(uid: string, email: string) {
  const year = new Date().getFullYear()
  const q = query(
    collection(db, 'leaves'),
    where('staffId', '==', uid),
    where('status', '==', 'Approved')
  )
  const snap = await getDocs(q)
  const approvedLeaves = snap.docs.map(d => d.data() as LeaveData)
  let usedDays = 0
  for (const leave of approvedLeaves) {
    const start = new Date(leave.startDate)
    const end = new Date(leave.endDate)
    if (start.getFullYear() === year) {
      usedDays += Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1)
    }
  }
  const balance = await getLeaveBalance(uid)
  if (balance) {
    await updateLeaveBalance(uid, usedDays)
  } else {
    await initLeaveBalance(uid, email)
    await updateLeaveBalance(uid, usedDays)
  }
  return usedDays
}

/* ─── Hire Services ─── */
export interface HireServiceData {
  id?: string
  title: string
  capacity: number
  price: number
  priceLabel: string
  description: string
  features: string[]
  imageUrl: string
  isActive: boolean
  subscriptionPlanId?: string
  createdAt: Timestamp
}

export async function getHireServices() {
  const q = query(collection(db, 'hire_services'), orderBy('createdAt', 'desc'))
  return getDocs(q)
}

export async function createHireService(data: Omit<HireServiceData, 'id' | 'createdAt'>) {
  return addDoc(collection(db, 'hire_services'), { ...data, createdAt: Timestamp.now() })
}

export async function updateHireService(id: string, data: Partial<HireServiceData>) {
  return updateDoc(doc(db, 'hire_services', id), data)
}

export async function deleteHireService(id: string) {
  return deleteDoc(doc(db, 'hire_services', id))
}

/* ─── Customers ─── */
export interface CustomerData {
  id?: string
  name: string
  phone: string
  email?: string
  createdAt: Timestamp
  lastBookingDate?: string
  totalBookings?: number
}

export async function saveCustomer(data: { name: string; phone: string; email?: string }) {
  const existing = await getDocs(query(collection(db, 'customers'), where('phone', '==', data.phone)))
  if (!existing.empty) {
    const docRef = existing.docs[0].ref
    await updateDoc(docRef, {
      name: data.name,
      email: data.email || existing.docs[0].data().email || '',
      lastBookingDate: new Date().toISOString().split('T')[0],
      totalBookings: (existing.docs[0].data().totalBookings || 0) + 1,
    })
    return docRef.id
  }
  const ref = await addDoc(collection(db, 'customers'), {
    name: data.name,
    phone: data.phone,
    email: data.email || '',
    createdAt: Timestamp.now(),
    lastBookingDate: new Date().toISOString().split('T')[0],
    totalBookings: 1,
  })
  return ref.id
}

export async function getAllCustomers() {
  const q = query(collection(db, 'customers'), orderBy('createdAt', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as CustomerData))
}

/* ─── Organizations ─── */
export interface OrganizationData {
  id?: string
  name: string
  address: string
  contactEmail: string
  contactPhone: string
  industry?: string
  employeeCount?: number
  adminUid: string
  logoUrl?: string
  uniqueId?: string
  createdAt: Timestamp
  isActive: boolean
}

export async function createOrganization(data: Omit<OrganizationData, 'id' | 'createdAt'>) {
  let uniqueId = data.uniqueId
  if (!uniqueId) {
    uniqueId = await generateUniqueOrgId()
  }
  const clean = cleanUndefined({ ...data, uniqueId, setupComplete: false, createdAt: Timestamp.now() })
  return addDoc(collection(db, 'organizations'), clean)
}

export async function generateUniqueOrgId(): Promise<string> {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code: string
  let exists = true
  do {
    code = 'ORG-' + Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
    const snap = await getDocs(query(collection(db, 'organizations'), where('uniqueId', '==', code), limit(1)))
    exists = !snap.empty
  } while (exists)
  return code
}

export async function getOrganizationById(id: string) {
  const snap = await getDoc(doc(db, 'organizations', id))
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as OrganizationData & { id: string }) : null
}

export async function getOrganizationByUniqueId(uniqueId: string) {
  const q = query(collection(db, 'organizations'), where('uniqueId', '==', uniqueId), limit(1))
  const snap = await getDocs(q)
  return snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as OrganizationData & { id: string })
}

export async function getOrganizationByEmail(email: string) {
  const q = query(collection(db, 'organizations'), where('contactEmail', '==', email), limit(1))
  const snap = await getDocs(q)
  return snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as OrganizationData & { id: string })
}

export async function getOrganizationByAdmin(uid: string) {
  const q = query(collection(db, 'organizations'), where('adminUid', '==', uid), limit(1))
  const snap = await getDocs(q)
  return snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as OrganizationData & { id: string })
}

export async function updateOrganization(id: string, data: Partial<OrganizationData>) {
  return updateDoc(doc(db, 'organizations', id), data)
}

export async function getAllOrganizations() {
  const snap = await getDocs(collection(db, 'organizations'))
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as OrganizationData & { id: string }))
}

export async function getEmployeeByOrgAndEmail(orgId: string, email: string) {
  const q = query(collection(db, 'employees'), where('orgId', '==', orgId), where('email', '==', email), limit(1))
  const snap = await getDocs(q)
  return snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as EmployeeData & { id: string })
}

export async function getEmployeeByEmail(email: string) {
  const q = query(collection(db, 'employees'), where('email', '==', email), limit(1))
  const snap = await getDocs(q)
  return snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as EmployeeData & { id: string })
}

/* ─── Subscription Plans ─── */
export interface SubscriptionPlanData {
  id?: string
  name: string
  durationMonths: number
  discountPercent: number
  description: string
  features: string[]
  effectFrom?: string
  effectTo?: string
  isActive: boolean
  createdAt: Timestamp
}

export async function getSubscriptionPlans(includeInactive = false) {
  const constraints: any[] = []
  if (!includeInactive) constraints.push(where('isActive', '==', true))
  const q = query(collection(db, 'subscription_plans'), ...constraints)
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as SubscriptionPlanData & { id: string }))
}

export async function getAllSubscriptionPlans() {
  return getSubscriptionPlans(true)
}

export async function createSubscriptionPlan(data: Omit<SubscriptionPlanData, 'id' | 'createdAt'>) {
  return addDoc(collection(db, 'subscription_plans'), { ...data, createdAt: Timestamp.now() })
}

export async function updateSubscriptionPlan(id: string, data: Partial<SubscriptionPlanData>) {
  return updateDoc(doc(db, 'subscription_plans', id), data)
}

export async function deleteSubscriptionPlan(id: string) {
  return deleteDoc(doc(db, 'subscription_plans', id))
}

/* ─── Subscriptions ─── */
export interface SubscriptionData {
  id?: string
  orgId: string
  planId: string
  planName: string
  busId: string
  busName: string
  seats: number
  totalAmount: number
  durationMonths: number
  startDate: string
  endDate: string
  status: 'active' | 'expired' | 'cancelled' | 'pending'
  paymentStatus: 'paid' | 'unpaid' | 'failed'
  subPlanId?: string
  createdAt: Timestamp
}

export async function createSubscription(data: Omit<SubscriptionData, 'id' | 'createdAt'>) {
  const clean = cleanUndefined({ ...data, createdAt: Timestamp.now() })
  return addDoc(collection(db, 'subscriptions'), clean)
}

export async function getSubscriptionsByOrg(orgId: string) {
  const q = query(collection(db, 'subscriptions'), where('orgId', '==', orgId), orderBy('createdAt', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as SubscriptionData & { id: string }))
}

export async function getAllSubscriptions() {
  const q = query(collection(db, 'subscriptions'), orderBy('createdAt', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as SubscriptionData & { id: string }))
}

export async function updateSubscription(id: string, data: Partial<SubscriptionData>) {
  return updateDoc(doc(db, 'subscriptions', id), data)
}

export async function deleteSubscription(id: string) {
  return deleteDoc(doc(db, 'subscriptions', id))
}

export async function deleteOrganization(id: string) {
  const [userSnap, empSnap, driverSnap] = await Promise.all([
    getDocs(query(collection(db, 'users'), where('orgId', '==', id))),
    getDocs(query(collection(db, 'employees'), where('orgId', '==', id))),
    getDocs(query(collection(db, 'drivers'), where('orgId', '==', id))),
  ])
  const dels: Promise<void>[] = []
  userSnap.docs.forEach(d => dels.push(deleteDoc(doc(db, 'users', d.id))))
  empSnap.docs.forEach(d => dels.push(deleteDoc(doc(db, 'employees', d.id))))
  driverSnap.docs.forEach(d => dels.push(deleteDoc(doc(db, 'drivers', d.id))))
  dels.push(deleteDoc(doc(db, 'organizations', id)))
  await Promise.all(dels)
}

export async function getSubscriptionRevenueStats() {
  const subs = await getAllSubscriptions()
  const active = subs.filter(s => s.status === 'active' && s.paymentStatus === 'paid')
  const totalRevenue = subs
    .filter(s => s.paymentStatus === 'paid')
    .reduce((sum, s) => sum + (s.totalAmount || 0), 0)
  const monthlyRevenue = active.reduce((sum, s) => sum + ((s.totalAmount || 0) / (s.durationMonths || 1)), 0)
  return {
    totalSubscriptions: subs.length,
    activeSubscriptions: active.length,
    pendingSubscriptions: subs.filter(s => s.paymentStatus === 'unpaid').length,
    expiredSubscriptions: subs.filter(s => s.status === 'expired').length,
    totalRevenue,
    monthlyRevenue: Math.round(monthlyRevenue),
    averageSubscriptionValue: active.length > 0 ? Math.round(totalRevenue / active.length) : 0,
  }
}

/* ─── Departments ─── */
export interface DepartmentData {
  id?: string
  orgId: string
  name: string
  createdAt: Timestamp
}

export async function createDepartment(orgId: string, name: string) {
  return addDoc(collection(db, 'departments'), { orgId, name, createdAt: Timestamp.now() })
}

export async function getDepartmentsByOrg(orgId: string) {
  const q = query(collection(db, 'departments'), where('orgId', '==', orgId))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as DepartmentData & { id: string }))
}

export async function updateDepartment(id: string, data: Partial<DepartmentData>) {
  return updateDoc(doc(db, 'departments', id), data)
}

export async function deleteDepartment(id: string) {
  return deleteDoc(doc(db, 'departments', id))
}

/* ─── Employees ─── */
export interface EmployeeData {
  id?: string
  orgId: string
  departmentId?: string
  fullName: string
  employeeId?: string
  phone: string
  email: string
  homeAddress: string
  latitude?: number
  longitude?: number
  shiftTime: string
  pickupPreference?: string
  isActive: boolean
  createdAt: Timestamp
}

export async function createEmployee(data: Omit<EmployeeData, 'id' | 'createdAt'>) {
  return addDoc(collection(db, 'employees'), { ...data, createdAt: Timestamp.now() })
}

export async function getEmployeesByOrg(orgId: string) {
  const q = query(collection(db, 'employees'), where('orgId', '==', orgId))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as EmployeeData & { id: string }))
}

export async function updateEmployee(id: string, data: Partial<EmployeeData>) {
  return updateDoc(doc(db, 'employees', id), data)
}

export async function deleteEmployee(id: string) {
  return deleteDoc(doc(db, 'employees', id))
}

export async function bulkCreateEmployees(orgId: string, employees: Omit<EmployeeData, 'id' | 'orgId' | 'createdAt' | 'isActive'>[]) {
  const batch = employees.map(e =>
    addDoc(collection(db, 'employees'), {
      ...e,
      orgId,
      isActive: true,
      createdAt: Timestamp.now(),
    })
  )
  return Promise.all(batch)
}

/* ─── Drivers ─── */
export interface DriverData {
  id?: string
  orgId?: string
  routeId?: string
  fullName: string
  phone: string
  email: string
  licenseNumber: string
  assignedBus?: string
  isActive: boolean
  createdAt: Timestamp
}

export async function createDriver(data: Omit<DriverData, 'id' | 'createdAt'>) {
  return addDoc(collection(db, 'drivers'), { ...data, createdAt: Timestamp.now() })
}

export async function getDriversByOrg(orgId: string) {
  const q = query(collection(db, 'drivers'), where('orgId', '==', orgId))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as DriverData & { id: string }))
}

export async function updateDriver(id: string, data: Partial<DriverData>) {
  return updateDoc(doc(db, 'drivers', id), data)
}

export async function deleteDriver(id: string) {
  return deleteDoc(doc(db, 'drivers', id))
}

export async function getAllDrivers() {
  const q = query(collection(db, 'drivers'), orderBy('createdAt', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as DriverData & { id: string }))
}

export async function getDriverById(id: string) {
  const snap = await getDoc(doc(db, 'drivers', id))
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as DriverData & { id: string }) : null
}

export async function getHireServiceById(id: string) {
  const snap = await getDoc(doc(db, 'hire_services', id))
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as HireServiceData & { id: string }) : null
}

/* ─── Subscription Sub Plans ─── */
export interface SubPlanData {
  id?: string
  subscriptionPlanId: string
  name: string
  description: string
  price: number
  seatCapacity: number
  smsLimit: number
  features: string[]
  isActive: boolean
  createdAt: Timestamp
}

export async function getSubPlans(includeInactive = false) {
  const constraints: any[] = []
  if (!includeInactive) constraints.push(where('isActive', '==', true))
  const q = query(collection(db, 'sub_plans'), ...constraints)
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as SubPlanData & { id: string }))
}

export async function getAllSubPlans() {
  return getSubPlans(true)
}

export async function getSubPlansBySubscriptionPlan(subscriptionPlanId: string, includeInactive = false) {
  const constraints: any[] = [where('subscriptionPlanId', '==', subscriptionPlanId)]
  if (!includeInactive) constraints.push(where('isActive', '==', true))
  const q = query(collection(db, 'sub_plans'), ...constraints)
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as SubPlanData & { id: string }))
}

export async function createSubPlan(data: Omit<SubPlanData, 'id' | 'createdAt'>) {
  return addDoc(collection(db, 'sub_plans'), { ...data, createdAt: Timestamp.now() })
}

export async function updateSubPlan(id: string, data: Partial<SubPlanData>) {
  return updateDoc(doc(db, 'sub_plans', id), data)
}

export async function deleteSubPlan(id: string) {
  return deleteDoc(doc(db, 'sub_plans', id))
}

/* ─── SMS History ─── */
export interface SmsHistoryData {
  id?: string
  message: string
  recipientCount: number
  groups: string[]
  sentBy: string
  orgId?: string
  sentAt: Timestamp
}

export async function saveSmsHistory(data: Omit<SmsHistoryData, 'id' | 'sentAt'>) {
  return addDoc(collection(db, 'sms_history'), { ...data, sentAt: Timestamp.now() })
}

export async function getSmsHistory() {
  const q = query(collection(db, 'sms_history'), orderBy('sentAt', 'desc'))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as SmsHistoryData & { id: string }))
}

export async function deleteSmsHistory(id: string) {
  return deleteDoc(doc(db, 'sms_history', id))
}

export async function getSmsHistoryByOrg(orgId: string, monthPrefix: string) {
  const start = `${monthPrefix}-01`
  const end = `${monthPrefix}-31`
  const q = query(
    collection(db, 'sms_history'),
    where('orgId', '==', orgId),
    where('sentAt', '>=', new Date(start)),
    where('sentAt', '<=', new Date(end + 'T23:59:59')),
    orderBy('sentAt', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as SmsHistoryData & { id: string }))
}

export async function getOrgSmsCount(orgId: string, monthPrefix: string): Promise<number> {
  const records = await getSmsHistoryByOrg(orgId, monthPrefix)
  return records.reduce((sum, r) => sum + (r.recipientCount || 0), 0)
}

export async function getActiveSubscription(orgId: string) {
  const q = query(
    collection(db, 'subscriptions'),
    where('orgId', '==', orgId),
    orderBy('createdAt', 'desc'),
    limit(20)
  )
  const snap = await getDocs(q)
  const subs = snap.docs.map(d => ({ id: d.id, ...d.data() } as SubscriptionData & { id: string }))
  return subs.find(s => s.status === 'active' && s.paymentStatus === 'paid') || null
}

export async function getOrgPlanLimits(orgId: string) {
  const sub = await getActiveSubscription(orgId)
  if (sub?.subPlanId) {
    const snap = await getDoc(doc(db, 'sub_plans', sub.subPlanId))
    if (snap.exists()) {
      const plan = snap.data() as SubPlanData
      return {
        smsLimit: plan.smsLimit || 0,
        employeeLimit: Infinity,
        departmentLimit: Infinity,
        isFree: false,
      }
    }
  }
  return { smsLimit: 2, employeeLimit: 2, departmentLimit: 2, isFree: true }
}

/* ─── Org Messages ─── */
export interface OrgMessageData {
  id?: string
  orgId: string
  employeeId: string
  employeeName: string
  employeeEmail: string
  message: string
  read: boolean
  createdAt: Timestamp
}

export async function sendOrgMessage(data: Omit<OrgMessageData, 'id' | 'createdAt' | 'read'>) {
  return addDoc(collection(db, 'org_messages'), {
    ...data,
    read: false,
    createdAt: Timestamp.now(),
  })
}

export async function getOrgMessages(orgId: string) {
  const q = query(
    collection(db, 'org_messages'),
    where('orgId', '==', orgId),
    orderBy('createdAt', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as OrgMessageData & { id: string }))
}

export async function markOrgMessageRead(id: string) {
  return updateDoc(doc(db, 'org_messages', id), { read: true })
}

export async function getUnreadOrgMessageCount(orgId: string) {
  const q = query(
    collection(db, 'org_messages'),
    where('orgId', '==', orgId),
    where('read', '==', false)
  )
  const snap = await getDocs(q)
  return snap.size
}

/* ─── Vehicle Reports ─── */
export interface VehicleReportData {
  id?: string
  driverId: string
  driverName: string
  orgId: string
  busId: string
  busName: string
  title: string
  description: string
  status: 'Pending' | 'In Progress' | 'Resolved'
  createdAt: Timestamp
}

export async function createVehicleReport(data: Omit<VehicleReportData, 'id' | 'createdAt'>) {
  return addDoc(collection(db, 'vehicle_reports'), {
    ...data,
    createdAt: Timestamp.now(),
  })
}

export async function getVehicleReportsByOrg(orgId: string) {
  const q = query(
    collection(db, 'vehicle_reports'),
    where('orgId', '==', orgId),
    orderBy('createdAt', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as VehicleReportData & { id: string }))
}

export async function getVehicleReportsByDriver(driverId: string) {
  const q = query(
    collection(db, 'vehicle_reports'),
    where('driverId', '==', driverId),
    orderBy('createdAt', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as VehicleReportData & { id: string }))
}

export async function updateVehicleReportStatus(id: string, status: VehicleReportData['status']) {
  return updateDoc(doc(db, 'vehicle_reports', id), { status })
}

/* ─── Boarding Manifest ─── */
export async function getAttendanceByDriver(driverId: string, date: string) {
  const q = query(
    collection(db, 'qr_codes'),
    where('driverId', '==', driverId)
  )
  const snap = await getDocs(q)
  const records: { employeeId: string; scannedAt?: Timestamp; qrId: string }[] = []
  snap.docs.forEach(d => {
    const dta = d.data()
    if (dta.isUsed === true && dta.date === date && dta.scannedBy) {
      records.push({ employeeId: dta.scannedBy, scannedAt: dta.scannedAt, qrId: d.id })
    }
  })
  return records
}

/* ─── Leave by Org ─── */
export async function getLeavesByOrg(orgId: string) {
  const q = query(
    collection(db, 'leaves'),
    orderBy('createdAt', 'desc')
  )
  const snap = await getDocs(q)
  const all = snap.docs.map(d => ({ id: d.id, ...d.data() } as LeaveData & { id: string }))
  const empSnap = await getDocs(query(collection(db, 'employees'), where('orgId', '==', orgId)))
  const empEmails = new Set(empSnap.docs.map(d => d.data().email))
  return all.filter(l => empEmails.has(l.staffEmail))
}

/* ─── QR Codes ─── */
export interface QRCodeData {
  id?: string
  driverId: string
  orgId: string
  date: string
  code: string
  isUsed: boolean
  scannedBy: string | null
  createdAt: Timestamp
  scannedAt?: Timestamp
}

export async function createQRCode(data: Omit<QRCodeData, 'id' | 'createdAt'>) {
  return addDoc(collection(db, 'qr_codes'), {
    ...data,
    createdAt: Timestamp.now(),
  })
}

export async function getQRCodeById(id: string) {
  const snap = await getDoc(doc(db, 'qr_codes', id))
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as QRCodeData & { id: string }) : null
}

export async function getActiveQRCodeForDriver(driverId: string, date: string) {
  const q = query(
    collection(db, 'qr_codes'),
    where('driverId', '==', driverId)
  )
  const snap = await getDocs(q)
  const candidates = snap.docs
    .map(d => ({ id: d.id, ...d.data() } as QRCodeData & { id: string }))
    .filter(d => d.date === date && d.isUsed === false)
    .sort((a, b) => {
      const aTime = a.createdAt?.toMillis() || 0
      const bTime = b.createdAt?.toMillis() || 0
      return bTime - aTime
    })
  return candidates[0] || null
}

export async function markQRCodeAsUsed(id: string, employeeId: string) {
  return updateDoc(doc(db, 'qr_codes', id), {
    isUsed: true,
    scannedBy: employeeId,
    scannedAt: Timestamp.now(),
  })
}

export async function getAttendanceByStaffAndDate(staffId: string, date: string) {
  const q = query(
    collection(db, 'attendance'),
    where('staffId', '==', staffId),
    where('date', '==', date),
    limit(1)
  )
  const snap = await getDocs(q)
  return snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as AttendanceData & { id: string })
}

export async function getDriverByEmail(email: string) {
  const q = query(collection(db, 'drivers'), where('email', '==', email), limit(1))
  const snap = await getDocs(q)
  return snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as DriverData & { id: string })
}

export async function getDriverByPhone(phone: string) {
  const q = query(collection(db, 'drivers'), where('phone', '==', phone), limit(1))
  const snap = await getDocs(q)
  return snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as DriverData & { id: string })
}

export async function getDriverByUid(uid: string) {
  const q = query(collection(db, 'drivers'), where('uid', '==', uid), limit(1))
  const snap = await getDocs(q)
  return snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as DriverData & { id: string })
}

/* ─── Admin Chat (Org Admin ↔ Super Admin) ─── */
export interface AdminConversationData {
  id?: string
  orgId: string
  orgName: string
  superAdminId: string
  superAdminName: string
  lastMessage: string
  lastMessageAt: Timestamp
  lastMessageBy: string
  unreadOrg: number
  unreadSuper: number
  status: 'active' | 'archived'
  createdAt: Timestamp
}

export interface AdminChatMessageData {
  id?: string
  conversationId: string
  senderId: string
  senderName: string
  senderRole: 'org_admin' | 'super_admin'
  text: string
  messageType: 'text' | 'service_request'
  edited: boolean
  editedAt: Timestamp | null
  deletedAt: Timestamp | null
  reactions: Record<string, string>
  readBy: string[]
  createdAt: Timestamp
  starredBy?: string[]
  replyTo?: { id: string; text: string; senderName: string }
  serviceRequest?: {
    type: 'excursion' | 'event_transport' | 'extra_bus' | 'other'
    title: string
    description: string
    dateNeeded: string
    passengers: number
    estimatedCost: string
    status: 'pending' | 'reviewing' | 'accepted' | 'declined' | 'negotiating'
  }
}

export async function createAdminConversation(data: Omit<AdminConversationData, 'id' | 'createdAt' | 'lastMessage' | 'lastMessageAt' | 'lastMessageBy' | 'unreadOrg' | 'unreadSuper'>) {
  return addDoc(collection(db, 'admin_conversations'), {
    ...data,
    lastMessage: '',
    lastMessageAt: Timestamp.now(),
    lastMessageBy: '',
    unreadOrg: 0,
    unreadSuper: 0,
    status: 'active',
    createdAt: Timestamp.now(),
  })
}

export async function getAdminConversationsByOrg(orgId: string) {
  try {
    const q = query(
      collection(db, 'admin_conversations'),
      where('orgId', '==', orgId),
      where('status', '==', 'active'),
      orderBy('lastMessageAt', 'desc')
    )
    const snap = await getDocs(q)
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as AdminConversationData & { id: string }))
  } catch (e) {
    console.warn('getAdminConversationsByOrg ordered query failed, falling back to simple fetch', e)
    const q = query(
      collection(db, 'admin_conversations'),
      where('orgId', '==', orgId),
      where('status', '==', 'active')
    )
    const snap = await getDocs(q)
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as AdminConversationData & { id: string }))
    list.sort((a, b) => {
      const aTime = a.lastMessageAt?.toMillis() || 0
      const bTime = b.lastMessageAt?.toMillis() || 0
      return bTime - aTime
    })
    return list
  }
}

export async function getAllAdminConversations() {
  try {
    const q = query(
      collection(db, 'admin_conversations'),
      where('status', '==', 'active'),
      orderBy('lastMessageAt', 'desc')
    )
    const snap = await getDocs(q)
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as AdminConversationData & { id: string }))
  } catch (e) {
    console.warn('getAllAdminConversations ordered query failed, falling back to simple fetch', e)
    const q = query(collection(db, 'admin_conversations'), where('status', '==', 'active'))
    const snap = await getDocs(q)
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as AdminConversationData & { id: string }))
    list.sort((a, b) => {
      const aTime = a.lastMessageAt?.toMillis() || 0
      const bTime = b.lastMessageAt?.toMillis() || 0
      return bTime - aTime
    })
    return list
  }
}

export async function updateAdminConversationLastMessage(id: string, data: { lastMessage: string; lastMessageAt: Timestamp; lastMessageBy: string }) {
  return updateDoc(doc(db, 'admin_conversations', id), data)
}

export async function incrementAdminConversationUnread(conversationId: string, field: 'unreadOrg' | 'unreadSuper') {
  const ref = doc(db, 'admin_conversations', conversationId)
  return updateDoc(ref, { [field]: increment(1) })
}

export async function resetAdminConversationUnread(conversationId: string, field: 'unreadOrg' | 'unreadSuper') {
  return updateDoc(doc(db, 'admin_conversations', conversationId), { [field]: 0 })
}

export async function sendAdminChatMessage(data: Omit<AdminChatMessageData, 'id' | 'createdAt'>) {
  return addDoc(collection(db, 'admin_chat_messages'), {
    ...data,
    createdAt: Timestamp.now(),
  })
}

export async function getAdminChatMessages(conversationId: string) {
  const q = query(
    collection(db, 'admin_chat_messages'),
    where('conversationId', '==', conversationId)
  )
  const snap = await getDocs(q)
  const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as AdminChatMessageData & { id: string }))
  list.sort((a, b) => {
    const aTime = a.createdAt?.toMillis() || 0
    const bTime = b.createdAt?.toMillis() || 0
    return aTime - bTime
  })
  return list
}

export function subscribeAdminChatMessages(conversationId: string, callback: (messages: (AdminChatMessageData & { id: string })[]) => void) {
  const q = query(
    collection(db, 'admin_chat_messages'),
    where('conversationId', '==', conversationId)
  )
  return onSnapshot(q, (snap) => {
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as AdminChatMessageData & { id: string }))
    list.sort((a, b) => {
      const aTime = a.createdAt?.toMillis() || 0
      const bTime = b.createdAt?.toMillis() || 0
      return aTime - bTime
    })
    callback(list)
  })
}

export async function editAdminChatMessage(messageId: string, newText: string) {
  return updateDoc(doc(db, 'admin_chat_messages', messageId), {
    text: newText,
    edited: true,
    editedAt: Timestamp.now(),
  })
}

export async function deleteAdminChatMessage(messageId: string) {
  return updateDoc(doc(db, 'admin_chat_messages', messageId), {
    text: '',
    deletedAt: Timestamp.now(),
  })
}

export async function reactToAdminChatMessage(messageId: string, email: string, emoji: string) {
  const ref = doc(db, 'admin_chat_messages', messageId)
  return setDoc(ref, { reactions: { [email]: emoji } }, { merge: true })
}

export async function removeAdminChatReaction(messageId: string, email: string) {
  const ref = doc(db, 'admin_chat_messages', messageId)
  return updateDoc(ref, { [`reactions.${email}`]: deleteField() })
}

export async function starAdminChatMessage(messageId: string, email: string) {
  const ref = doc(db, 'admin_chat_messages', messageId)
  return updateDoc(ref, { starredBy: arrayUnion(email) })
}

export async function unstarAdminChatMessage(messageId: string, email: string) {
  const ref = doc(db, 'admin_chat_messages', messageId)
  return updateDoc(ref, { starredBy: arrayRemove(email) })
}

export async function markAdminChatMessageRead(messageId: string, email: string) {
  const ref = doc(db, 'admin_chat_messages', messageId)
  return updateDoc(ref, { readBy: arrayUnion(email) })
}

export async function getAdminConversationByOrgAndSuper(orgId: string, superAdminId: string) {
  const q = query(
    collection(db, 'admin_conversations'),
    where('orgId', '==', orgId),
    where('superAdminId', '==', superAdminId),
    where('status', '==', 'active'),
    limit(1)
  )
  const snap = await getDocs(q)
  return snap.empty ? null : ({ id: snap.docs[0].id, ...snap.docs[0].data() } as AdminConversationData & { id: string })
}

export async function getAdminConversationById(id: string) {
  const snap = await getDoc(doc(db, 'admin_conversations', id))
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as AdminConversationData & { id: string }) : null
}

// ====== EMPLOYEE CHAT ======

export interface EmployeeConversationData {
  id?: string
  orgId: string
  participantIds: string[]
  participantNames: Record<string, string>
  participantEmails: Record<string, string>
  participantRoles: Record<string, 'employee' | 'org_admin'>
  type: 'admin' | 'peer' | 'broadcast'
  lastMessage: string
  lastMessageAt: Timestamp
  lastMessageBy: string
  unreadCounts: Record<string, number>
  createdAt: Timestamp
}

export interface EmployeeChatMessageData {
  id?: string
  conversationId: string
  senderId: string
  senderName: string
  senderRole: 'employee' | 'org_admin'
  text: string
  edited: boolean
  editedAt: Timestamp | null
  deletedAt: Timestamp | null
  reactions: Record<string, string>
  readBy: string[]
  createdAt: Timestamp
  starredBy?: string[]
  replyTo?: { id: string; text: string; senderName: string }
}

export async function createEmployeeConversation(data: Omit<EmployeeConversationData, 'id' | 'createdAt' | 'lastMessage' | 'lastMessageAt' | 'lastMessageBy' | 'unreadCounts'>) {
  return addDoc(collection(db, 'employee_conversations'), {
    ...data,
    lastMessage: '',
    lastMessageAt: Timestamp.now(),
    lastMessageBy: '',
    unreadCounts: {},
    createdAt: Timestamp.now(),
  })
}

export async function getEmployeeConversationsByParticipant(uid: string) {
  const q = query(
    collection(db, 'employee_conversations'),
    where('participantIds', 'array-contains', uid),
    orderBy('lastMessageAt', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as EmployeeConversationData & { id: string }))
}

export async function getEmployeeConversationsByOrg(orgId: string) {
  const q = query(
    collection(db, 'employee_conversations'),
    where('orgId', '==', orgId),
    orderBy('lastMessageAt', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as EmployeeConversationData & { id: string }))
}

export async function findEmployeePeerConversation(uid1: string, uid2: string) {
  // Find existing 1-on-1 conversation between two participants
  const q1 = query(
    collection(db, 'employee_conversations'),
    where('participantIds', 'array-contains', uid1)
  )
  const snap = await getDocs(q1)
  for (const doc of snap.docs) {
    const data = doc.data() as EmployeeConversationData
    if (data.participantIds.includes(uid2) && data.type !== 'broadcast') {
      return { id: doc.id, ...data } as EmployeeConversationData & { id: string }
    }
  }
  return null
}

export async function sendEmployeeChatMessage(data: Omit<EmployeeChatMessageData, 'id' | 'createdAt'>) {
  const msgRef = await addDoc(collection(db, 'employee_chat_messages'), {
    ...data,
    createdAt: Timestamp.now(),
  })

  // Update parent conversation last message, timestamp, and sender
  try {
    const convRef = doc(db, 'employee_conversations', data.conversationId)
    const convSnap = await getDoc(convRef)
    if (convSnap.exists()) {
      const convData = convSnap.data() as EmployeeConversationData
      const otherId = convData.participantIds.find(uid => uid !== data.senderId)

      const updates: any = {
        lastMessage: data.text,
        lastMessageAt: Timestamp.now(),
        lastMessageBy: data.senderId,
      }

      if (otherId) {
        updates[`unreadCounts.${otherId}`] = increment(1)
      }

      await updateDoc(convRef, updates)
    }
  } catch (err) {
    console.error('Error updating parent employee conversation:', err)
  }

  return msgRef
}

export function subscribeEmployeeChatMessages(conversationId: string, callback: (messages: (EmployeeChatMessageData & { id: string })[]) => void) {
  const q = query(
    collection(db, 'employee_chat_messages'),
    where('conversationId', '==', conversationId)
  )
  return onSnapshot(q, (snap) => {
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as EmployeeChatMessageData & { id: string }))
    list.sort((a, b) => {
      const aTime = a.createdAt?.toMillis() || 0
      const bTime = b.createdAt?.toMillis() || 0
      return aTime - bTime
    })
    callback(list)
  })
}

export async function updateEmployeeConversationLastMessage(id: string, data: { lastMessage: string; lastMessageAt: Timestamp; lastMessageBy: string }) {
  return updateDoc(doc(db, 'employee_conversations', id), data)
}

export async function incrementEmployeeConversationUnread(conversationId: string, uid: string) {
  const ref = doc(db, 'employee_conversations', conversationId)
  return updateDoc(ref, { [`unreadCounts.${uid}`]: increment(1) })
}

export async function resetEmployeeConversationUnread(conversationId: string, uid: string) {
  const ref = doc(db, 'employee_conversations', conversationId)
  return updateDoc(ref, { [`unreadCounts.${uid}`]: 0 })
}

export async function editEmployeeChatMessage(messageId: string, newText: string) {
  return updateDoc(doc(db, 'employee_chat_messages', messageId), {
    text: newText,
    edited: true,
    editedAt: Timestamp.now(),
  })
}

export async function deleteEmployeeChatMessage(messageId: string) {
  return updateDoc(doc(db, 'employee_chat_messages', messageId), {
    text: '',
    deletedAt: Timestamp.now(),
  })
}

export async function reactToEmployeeChatMessage(messageId: string, email: string, emoji: string) {
  const ref = doc(db, 'employee_chat_messages', messageId)
  return setDoc(ref, { reactions: { [email]: emoji } }, { merge: true })
}

export async function removeEmployeeChatReaction(messageId: string, email: string) {
  const ref = doc(db, 'employee_chat_messages', messageId)
  return updateDoc(ref, { [`reactions.${email}`]: deleteField() })
}

export async function starEmployeeChatMessage(messageId: string, email: string) {
  const ref = doc(db, 'employee_chat_messages', messageId)
  return updateDoc(ref, { starredBy: arrayUnion(email) })
}

export async function unstarEmployeeChatMessage(messageId: string, email: string) {
  const ref = doc(db, 'employee_chat_messages', messageId)
  return updateDoc(ref, { starredBy: arrayRemove(email) })
}

export async function markEmployeeChatMessageRead(messageId: string, email: string) {
  const ref = doc(db, 'employee_chat_messages', messageId)
  return updateDoc(ref, { readBy: arrayUnion(email) })
}

export { Timestamp, increment, arrayUnion, arrayRemove, deleteField }
