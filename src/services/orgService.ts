import { functions } from '../firebase'
import { httpsCallable } from 'firebase/functions'

const sendOTP = httpsCallable(functions, 'sendOTP')
const verifyOTP = httpsCallable(functions, 'verifyOTP')
const createEmployeeUser = httpsCallable(functions, 'createEmployeeUser')
const createOrgAdminUser = httpsCallable(functions, 'createOrgAdminUser')
const getOrgByCode = httpsCallable(functions, 'getOrgByCode')
const createDriverUser = httpsCallable(functions, 'createDriverUser')
const scanQRCode = httpsCallable(functions, 'scanQRCode')
const resendDriverCredentials = httpsCallable(functions, 'resendDriverCredentials')
const syncAllDrivers = httpsCallable(functions, 'syncAllDrivers')
const updateUserCredentials = httpsCallable(functions, 'updateUserCredentials')
const createAdminConversationFn = httpsCallable<{ orgId: string; orgName: string }, { id: string }>(functions, 'createAdminConversation')
const sendAdminChatMessageFn = httpsCallable<any, { id: string }>(functions, 'sendAdminChatMessage')

export async function callUpdateUserCredentials(params: { uid: string; email: string; phone?: string; password?: string; role: string }) {
  const result = await updateUserCredentials(params)
  return result.data as { success: boolean }
}

export async function callSyncAllDrivers() {
  const result = await syncAllDrivers()
  return result.data as { success: boolean; results: string[] }
}

export async function callCreateAdminConversation(params: { orgId: string; orgName: string }) {
  const result = await createAdminConversationFn(params)
  return result.data as { id: string }
}

export async function callSendAdminChatMessage(params: any) {
  const result = await sendAdminChatMessageFn(params)
  return result.data as { id: string }
}

export async function callSendOTP(params: { orgId: string; email: string; phone?: string }) {
  const result = await sendOTP(params)
  return result.data as { success: boolean }
}

export async function callVerifyOTP(params: { orgId: string; email: string; otp: string }) {
  const result = await verifyOTP(params)
  return result.data as { success: boolean }
}

export async function callCreateEmployeeUser(params: { orgId: string; email: string; fullName: string; phone?: string; employeeId?: string; password?: string }) {
  const result = await createEmployeeUser(params)
  return result.data as { success: boolean; uid: string }
}

export async function callCreateOrgAdminUser(params: { orgId: string; email: string; fullName: string; phone?: string; password?: string }) {
  const result = await createOrgAdminUser(params)
  return result.data as { success: boolean; uid: string; password?: string }
}

export async function callGetOrgByCode(code: string) {
  const result = await getOrgByCode({ code })
  return (result.data as any).org as ({ id: string; name: string; adminUid: string; uniqueId: string; contactEmail: string; contactPhone: string } & Record<string, any>) | null
}

export async function callCreateDriverUser(params: { orgId?: string; email: string; fullName: string; phone?: string; licenseNumber: string; driverId?: string; password?: string }) {
  const result = await createDriverUser(params)
  return result.data as { success: boolean; uid: string; password: string }
}

export async function callScanQRCode(params: { qrId: string; employeeId: string }) {
  const result = await scanQRCode(params)
  return result.data as { success: boolean; attendanceId: string; newQrId: string; newCode: string }
}

export async function callResendDriverCredentials(params: { driverId: string }) {
  const result = await resendDriverCredentials(params)
  return result.data as { success: boolean; password: string }
}
