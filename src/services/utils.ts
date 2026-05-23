const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function getDaysLeft(endDate: string): number {
  const end = new Date(endDate)
  const now = new Date()
  const diff = end.getTime() - now.getTime()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}

export function getTrialDaysLeft(createdAt: any, trialDays: number = 3): number {
  if (!createdAt) return 0
  const created = createdAt.toDate ? createdAt.toDate() : new Date(createdAt)
  const end = new Date(created)
  end.setDate(end.getDate() + trialDays)
  const diff = end.getTime() - Date.now()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}

export function formatDate(d: string): string {
  const date = new Date(d)
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`
}

export function getHubtelErrorMessage(err: any): string {
  if (!err) return 'Payment failed to initialize.'
  const msg = err.details || err.message || ''
  const cleaned = msg.replace(/^[A-Z_]+(\s*:\s*)?/, '').trim()
  return cleaned || 'Payment failed to initialize. Please try again.'
}

export async function initHubtelPayment(config: {
  totalAmount: number
  description: string
  customerPhoneNumber?: string
  clientReference: string
  callbackUrl: string
  merchantAccount: string | number
  basicAuth: string
}) {
  if (!(window as any).CheckoutSdk) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://unified-pay.hubtel.com/js/v1/checkout.js'
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('Failed to load Hubtel SDK'))
      document.body.appendChild(script)
    })
  }
  const sdk = (window as any).CheckoutSdk
  if (!sdk) throw new Error('Hubtel SDK not found on window.')

  sdk.redirect({
    purchaseInfo: {
      amount: config.totalAmount,
      purchaseDescription: config.description,
      customerPhoneNumber: config.customerPhoneNumber || '',
      clientReference: config.clientReference,
    },
    config: {
      branding: 'enabled',
      callbackUrl: config.callbackUrl,
      merchantAccount: config.merchantAccount,
      basicAuth: config.basicAuth,
      integrationType: 'External',
    },
  })
}
