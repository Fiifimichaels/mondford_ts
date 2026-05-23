import { getFunctions, httpsCallable } from 'firebase/functions'
import { app } from '../firebase'

const functions = getFunctions(app)

export async function getHubtelSettings(): Promise<boolean> {
  const { doc, getDoc } = await import('firebase/firestore')
  const { db } = await import('../firebase')
  try {
    const snap = await getDoc(doc(db, 'settings', 'hubtel_payment'))
    if (!snap.exists()) return false
    const d = snap.data()
    // Settings saved by admin: clientId + clientSecret + merchantAccount
    // Or legacy pre-computed basicAuth
    if (!d.merchantAccount) return false
    if (d.basicAuth && typeof d.basicAuth === 'string' && d.basicAuth.startsWith('Basic ')) return true
    if (d.clientId && d.clientSecret) return true
    return false
  } catch {
    return false
  }
}

export interface HubtelCheckoutConfig {
  merchantAccount: string | number
  basicAuth: string
  clientReference: string
  callbackUrl: string
  totalAmount: number
  description: string
  customerPhoneNumber: string
  checkoutUrl?: string
  checkoutId?: string
  checkoutDirectUrl?: string
}

export async function createHubtelPayment(params: {
  totalAmount: number
  description: string
  returnUrl: string
  bookingId: string
  customerPhoneNumber?: string
}): Promise<HubtelCheckoutConfig> {
  const fn = httpsCallable<typeof params, HubtelCheckoutConfig>(functions, 'createHubtelPayment')
  const result = await fn(params)
  return result.data
}

export async function sendHubtelSMS(params: {
  to: string
  message: string
}): Promise<{ success: boolean }> {
  const fn = httpsCallable<typeof params, { success: boolean }>(functions, 'sendBookingSMS')
  const result = await fn(params)
  return result.data
}

export async function sendBookingEmail(params: {
  to: string
  subject: string
  html: string
}): Promise<{ success: boolean }> {
  const fn = httpsCallable<typeof params, { success: boolean }>(functions, 'sendBookingEmail')
  const result = await fn(params)
  return result.data
}
