import * as admin from 'firebase-admin'
import * as functions from 'firebase-functions'
import * as v1 from 'firebase-functions/v1'

admin.initializeApp()

const db = admin.firestore()

function basicAuth(clientId: string, clientSecret: string) {
  return 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
}

function getBaseUrl(): string {
  const projectId = process.env.GCLOUD_PROJECT || 'kts-sms'
  const region = 'us-central1'
  return `https://${region}-${projectId}.cloudfunctions.net`
}

function getAppUrl(): string {
  return process.env.APP_URL || 'https://mondfordtransport.com'
}

async function getPaymentSettings() {
  const snap = await db.doc('settings/hubtel_payment').get()
  const d = snap.exists ? snap.data()! : {}
  
  const clientId = process.env.HUBTEL_CLIENT_ID || d.clientId
  const clientSecret = process.env.HUBTEL_CLIENT_SECRET || d.clientSecret
  const merchantAccount = process.env.HUBTEL_MERCHANT_ACCOUNT || d.merchantAccount

  if (merchantAccount && clientId && clientSecret) {
    const basicAuthStr = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
    return { merchantAccount, basicAuth: 'Basic ' + basicAuthStr }
  }
  
  if (merchantAccount && d.basicAuth && d.basicAuth.startsWith('Basic ')) {
    return { merchantAccount, basicAuth: d.basicAuth }
  }

  return null
}

async function getSMSSettings() {
  const snap = await db.doc('settings/hubtel_sms').get()
  if (!snap.exists) return null
  const d = snap.data()!
  if (!d.clientId || !d.clientSecret) return null
  return { clientId: d.clientId, clientSecret: d.clientSecret, senderName: d.senderName || 'Mondford' }
}

async function getEmailSettings() {
  const snap = await db.doc('settings/email').get()
  if (!snap.exists) return null
  const d = snap.data()!
  if (!d.host || !d.user || !d.pass) return null
  return { host: d.host, port: parseInt(d.port || '587'), user: d.user, pass: d.pass, from: d.from || d.user }
}

async function sendEmail(params: { to: string; subject: string; html: string }) {
  const emailSettings = await getEmailSettings()
  if (!emailSettings) return

  const nodemailer = await import('nodemailer')
  const transporter = nodemailer.createTransport({
    host: emailSettings.host,
    port: emailSettings.port,
    secure: emailSettings.port === 465,
    auth: { user: emailSettings.user, pass: emailSettings.pass },
  })

  await transporter.sendMail({
    from: `"Mondford Transport" <${emailSettings.from}>`,
    to: params.to,
    subject: params.subject,
    html: params.html,
  })
}

async function sendSms(to: string, message: string) {
  const sms = await getSMSSettings()
  if (!sms) return
  try {
    const res = await fetch('https://api.hubtel.com/v1/messages/send', {
      method: 'POST',
      headers: {
        'Authorization': basicAuth(sms.clientId, sms.clientSecret),
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({ From: sms.senderName, To: to, Content: message, RegisteredDelivery: true }),
    })
    if (!res.ok) {
      const text = await res.text()
      functions.logger.error('SMS send error:', res.status, text)
    }
  } catch (e: any) {
    functions.logger.error('SMS send failed:', e)
  }
}

async function getTrialDays(): Promise<number> {
  try {
    const snap = await db.doc('settings/general').get()
    if (snap.exists) {
      const d = snap.data()!
      if (d.trialDays && typeof d.trialDays === 'number') return d.trialDays
    }
  } catch {}
  return 3
}

function formatDate(d: admin.firestore.Timestamp | Date | string): string {
  const date = d instanceof admin.firestore.Timestamp ? d.toDate() : new Date(d)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`
}

export const createHubtelPayment = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { totalAmount, description, returnUrl, bookingId, customerPhoneNumber } = data

  if (!totalAmount || !description || !returnUrl || !bookingId) {
    throw new functions.https.HttpsError('invalid-argument', 'totalAmount, description, returnUrl, and bookingId are required')
  }

  const payment = await getPaymentSettings()
  if (!payment) {
    throw new functions.https.HttpsError('failed-precondition', 'Hubtel Payment API credentials not configured. Add them in admin Settings.')
  }

  const callbackUrl = `${getBaseUrl()}/hubtelCallback?bookingId=${encodeURIComponent(bookingId)}`
  const clientReference = require('crypto').randomUUID().replace(/-/g, '').substring(0, 30)

  try {
    const formattedAmount = parseFloat(Number(totalAmount).toFixed(2))
    const body = {
      totalAmount: formattedAmount,
      description: description,
      callbackUrl: callbackUrl,
      returnUrl: returnUrl,
      merchantAccountNumber: String(payment.merchantAccount),
      cancellationUrl: returnUrl,
      clientReference: clientReference,
      payeeName: '',
      payeeMobileNumber: customerPhoneNumber || '',
    }

    functions.logger.info('Initiating Hubtel Payment request:', {
      endpoint: 'https://payproxyapi.hubtel.com/items/initiate',
      body,
    })

    const response = await fetch('https://payproxyapi.hubtel.com/items/initiate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': payment.basicAuth,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const errorText = await response.text()
      functions.logger.error('Hubtel payproxy API error:', response.status, errorText)
      throw new functions.https.HttpsError('internal', `Hubtel payment initiation failed (${response.status}): ${errorText}`)
    }

    const result = await response.json()
    functions.logger.info('Hubtel payment initiated successfully:', result)

    if (result.responseCode === '0000' && result.data) {
      return {
        checkoutUrl: result.data.checkoutUrl,
        checkoutId: result.data.checkoutId,
        checkoutDirectUrl: result.data.checkoutDirectUrl,
        clientReference: result.data.clientReference || clientReference,
        // Keep legacy fields for backward compatibility
        merchantAccount: payment.merchantAccount,
        basicAuth: payment.basicAuth,
        callbackUrl,
        totalAmount: formattedAmount,
        description,
        customerPhoneNumber: customerPhoneNumber || '',
      }
    } else {
      throw new functions.https.HttpsError('internal', `Hubtel API error: ${result.message || 'Unknown error'}`)
    }
  } catch (err: any) {
    functions.logger.error('Error initiating payment:', err)
    if (err instanceof functions.https.HttpsError) {
      throw err
    }
    throw new functions.https.HttpsError('internal', err.message || 'Failed to initiate payment')
  }
})

/* ─── Hubtel Payment Callback ─── */
export const hubtelCallback = functions.https.onRequest(async (req, res) => {
  try {
    const responseCode = req.query.ResponseCode as string || req.body?.ResponseCode
    const transactionId = req.query.TransactionId as string || req.body?.TransactionId
    const bookingId = (req.query.bookingId as string) || req.body?.bookingId
    const data = req.body || req.query
    const isSuccess = responseCode === '0000' || data?.status === 'success'

    if (!bookingId) {
      res.status(400).send('Missing bookingId')
      return
    }

    // Subscription payment callback: bookingId format "sub_{orgId}_{timestamp}"
    if (bookingId.startsWith('sub_')) {
      const parts = bookingId.split('_')
      const orgIdFromBooking = parts.length >= 3 ? parts.slice(1, -1).join('_') : null

      let subDoc: admin.firestore.DocumentSnapshot | null = null
      if (orgIdFromBooking) {
        const subSnap = await db.collection('subscriptions')
          .where('orgId', '==', orgIdFromBooking)
          .orderBy('createdAt', 'desc')
          .limit(1)
          .get()
        if (!subSnap.empty) subDoc = subSnap.docs[0]
      }

      if (!subDoc) {
        const fallback = await db.collection('subscriptions')
          .where('createdAt', '>', admin.firestore.Timestamp.fromMillis(Date.now() - 3600000))
          .orderBy('createdAt', 'desc')
          .limit(1)
          .get()
        if (!fallback.empty) subDoc = fallback.docs[0]
      }

      if (!subDoc) {
        res.status(404).send('Subscription not found')
        return
      }

      const subData = subDoc.data()
      if (!subData) {
        res.status(500).send('Subscription data missing')
        return
      }

      if (isSuccess) {
        await subDoc.ref.update({
          paymentStatus: 'paid',
          status: 'active',
          transactionId: transactionId || null,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        })

        const orgSnap = await db.collection('organizations').doc(subData.orgId).get()
        if (orgSnap.exists) {
          const orgData = orgSnap.data()!
          let orgCode = orgData.uniqueId

          if (!orgCode) {
            const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
            let exists = true
            do {
              orgCode = 'ORG-' + Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
              const existing = await db.collection('organizations').where('uniqueId', '==', orgCode).limit(1).get()
              exists = !existing.empty
            } while (exists)

            await orgSnap.ref.update({
              uniqueId: orgCode,
              setupComplete: true,
              setupVerifiedAt: admin.firestore.FieldValue.serverTimestamp(),
            })
          }

          // Send confirmation email
          try {
            await sendEmail({
              to: orgData.contactEmail,
              subject: 'Subscription Payment Confirmed — Mondford Transport',
              html: `
                <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#f9fafb">
                  <div style="text-align:center;padding:24px;background:#008f37;border-radius:12px 12px 0 0">
                    <h1 style="color:white;margin:0;font-size:20px">Payment Confirmed ✓</h1>
                  </div>
                  <div style="padding:32px;background:white;border-radius:0 0 12px 12px">
                    <p style="font-size:14px;color:#374151">Dear <strong>${orgData.name || 'Valued Customer'}</strong>,</p>
                    <p style="font-size:14px;color:#6b7280">Your subscription payment has been confirmed.</p>
                    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0">
                      <p style="margin:4px 0;font-size:13px"><strong>Plan:</strong> ${subData.planName || '—'}</p>
                      <p style="margin:4px 0;font-size:13px"><strong>Transaction ID:</strong> ${transactionId || '—'}</p>
                    </div>
                    <p style="font-size:12px;color:#9ca3af">Login at ${getAppUrl()}/org/login to manage your subscription.</p>
                  </div>
                </div>`,
            })
          } catch (e: any) {
            functions.logger.error('Failed to send payment confirmation email:', e)
          }

          // Send SMS
          if (orgData.contactPhone) {
            await sendSms(orgData.contactPhone, `Mondford Transport: Payment confirmed for ${subData.planName} subscription. Login at ${getAppUrl()}/org/login`)
          }
        }

        if (req.method === 'GET') {
          res.redirect(302, `${getAppUrl()}/org/payment-success?orgId=${encodeURIComponent(subData.orgId)}&email=${encodeURIComponent('')}`)
        } else {
          res.status(200).json({ status: 'success', transactionId: transactionId || null })
        }
      } else {
        await subDoc.ref.update({ paymentStatus: 'failed', updatedAt: admin.firestore.FieldValue.serverTimestamp() })
        if (req.method === 'GET') {
          res.redirect(302, `${getAppUrl()}/subscribe?payment=failed`)
        } else {
          res.status(200).json({ status: 'failed' })
        }
      }
      return
    }

    // Regular booking payment callback
    const bookingSnap = await db.collection('bookings').doc(bookingId).get()
    if (!bookingSnap.exists) {
      res.status(404).send('Booking not found')
      return
    }

    if (isSuccess) {
      await bookingSnap.ref.update({
        paymentStatus: 'paid',
        transactionId: transactionId || null,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
      if (req.method === 'GET') {
        res.redirect(302, `${getAppUrl()}/booking-success?id=${encodeURIComponent(bookingId)}`)
      } else {
        res.status(200).json({ status: 'success', transactionId: transactionId || null })
      }
    } else {
      await bookingSnap.ref.update({ paymentStatus: 'failed', updatedAt: admin.firestore.FieldValue.serverTimestamp() })
      if (req.method === 'GET') {
        res.redirect(302, `${getAppUrl()}/checkout?payment=failed`)
      } else {
        res.status(200).json({ status: 'failed' })
      }
    }
  } catch (err: any) {
    functions.logger.error('Hubtel callback error:', err)
    res.status(500).send('Internal server error')
  }
})

export const sendBookingSMS = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { to, message } = data

  if (!to || !message) {
    throw new functions.https.HttpsError('invalid-argument', 'to and message are required')
  }

  const sms = await getSMSSettings()
  if (!sms) {
    throw new functions.https.HttpsError('failed-precondition', 'Hubtel SMS API credentials not configured')
  }

  const res = await fetch('https://api.hubtel.com/v1/messages/send', {
    method: 'POST',
    headers: {
      'Authorization': basicAuth(sms.clientId, sms.clientSecret),
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({
      From: sms.senderName,
      To: to,
      Content: message,
      RegisteredDelivery: true,
    }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new functions.https.HttpsError('internal', `Hubtel SMS error (${res.status}): ${text}`)
  }

  return { success: true }
})

export const sendBookingEmail = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { to, subject, html } = data

  if (!to || !subject || !html) {
    throw new functions.https.HttpsError('invalid-argument', 'to, subject, and html are required')
  }

  try {
    await sendEmail({ to, subject, html })
    return { success: true }
  } catch (err: any) {
    throw new functions.https.HttpsError('internal', `Email failed: ${err.message}`)
  }
})

/* ─── Organization Lookup ─── */
export const getOrgByCode = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { code } = data
  if (!code) {
    throw new functions.https.HttpsError('invalid-argument', 'code is required')
  }
  const snap = await db.collection('organizations')
    .where('uniqueId', '==', code.toUpperCase())
    .limit(1)
    .get()
  if (snap.empty) return { org: null }
  const doc = snap.docs[0]
  return { org: { id: doc.id, ...doc.data() } }
})

/* ─── Organization OTP Functions ─── */
export const sendOTP = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { orgId, email, phone } = data
  if (!orgId || !email) {
    throw new functions.https.HttpsError('invalid-argument', 'orgId and email are required')
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString()
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000) // 10 min expiry

  await db.collection('org_otps').add({
    orgId,
    email,
    phone: phone || '',
    otp,
    expiresAt: admin.firestore.Timestamp.fromDate(expiresAt),
    verified: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  // Send OTP via email
  const emailHtml = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#f9fafb">
      <div style="text-align:center;padding:24px;background:#008f37;border-radius:12px 12px 0 0">
        <h1 style="color:white;margin:0;font-size:20px">Organization Setup OTP</h1>
      </div>
      <div style="padding:32px;background:white;border-radius:0 0 12px 12px">
        <p style="font-size:14px;color:#374151">Use the code below to complete your organization dashboard setup:</p>
        <div style="text-align:center;padding:20px;margin:16px 0;background:#f0fdf4;border-radius:8px;font-size:32px;font-weight:700;letter-spacing:8px;color:#008f37">${otp}</div>
        <p style="font-size:12px;color:#9ca3af">This code expires in 10 minutes.</p>
      </div>
    </div>
  `
  try { await sendEmail({ to: email, subject: 'Your Organization Setup OTP — Mondford Transport', html: emailHtml }) } catch {}
  // Send OTP via SMS
  if (phone) {
    const smsCreds = await getSMSSettings()
    if (smsCreds) {
      const msg = `Mondford Transport: Your organization setup OTP is ${otp}. Expires in 10 minutes.`
      try {
        await fetch('https://api.hubtel.com/v1/messages/send', {
          method: 'POST',
          headers: {
            'Authorization': basicAuth(smsCreds.clientId, smsCreds.clientSecret),
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({ From: smsCreds.senderName, To: phone, Content: msg, RegisteredDelivery: true }),
        })
      } catch {}
    }
  }
  return { success: true }
})

export const verifyOTP = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { orgId, email, otp } = data
  if (!orgId || !email || !otp) {
    throw new functions.https.HttpsError('invalid-argument', 'orgId, email, and otp are required')
  }

  const snap = await db.collection('org_otps')
    .where('orgId', '==', orgId)
    .where('email', '==', email)
    .where('verified', '==', false)
    .orderBy('createdAt', 'desc')
    .limit(1)
    .get()

  if (snap.empty) {
    throw new functions.https.HttpsError('not-found', 'No pending OTP found. Request a new one.')
  }

  const doc = snap.docs[0]
  const d = doc.data()!

  if (d.otp !== otp) {
    throw new functions.https.HttpsError('permission-denied', 'Invalid OTP code.')
  }

  if (d.expiresAt.toDate() < new Date()) {
    throw new functions.https.HttpsError('deadline-exceeded', 'OTP has expired. Request a new one.')
  }

  await doc.ref.update({ verified: true })

  // Mark organization as setup complete
  const orgSnap = await db.collection('organizations').doc(orgId).get()
  if (orgSnap.exists) {
    await orgSnap.ref.update({ setupComplete: true, setupVerifiedAt: admin.firestore.FieldValue.serverTimestamp() })
  }

  // Mark subscription as active
  const subSnap = await db.collection('subscriptions')
    .where('orgId', '==', orgId)
    .where('paymentStatus', '==', 'paid')
    .limit(1)
    .get()
  if (!subSnap.empty) {
    await subSnap.docs[0].ref.update({ status: 'active' })
  }

  return { success: true }
})

export const createEmployeeUser = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { orgId, email, fullName, phone, employeeId, password: customPassword } = data
  if (!orgId || !email || !fullName) {
    throw new functions.https.HttpsError('invalid-argument', 'orgId, email, and fullName are required')
  }

  try {
    const password = customPassword || (Math.random().toString(36).slice(-10) + Math.random().toString(10).slice(-4))

    // Check if Auth user already exists, create or update
    let uid: string
    try {
      const existingUser = await admin.auth().getUserByEmail(email)
      uid = existingUser.uid
      await admin.auth().updateUser(uid, { password, displayName: fullName })
    } catch (err: any) {
      if (err.code !== 'auth/user-not-found') throw err
      const userRecord = await admin.auth().createUser({ email, password, displayName: fullName })
      uid = userRecord.uid
    }

    // Save user record in Firestore
    await db.collection('users').doc(uid).set({
      uid,
      email,
      role: 'org_staff',
      displayName: fullName,
      orgId,
      employeeId: employeeId || '',
      isActive: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      createdBy: 'admin',
    }, { merge: true })

    // Get organization details
    let orgCode = orgId
    let orgName = 'Your Organization'
    const orgSnap = await db.collection('organizations').doc(orgId).get()
    if (orgSnap.exists) {
      const orgData = orgSnap.data()!
      if (orgData.uniqueId) orgCode = orgData.uniqueId
      if (orgData.name) orgName = orgData.name
    }

    const emailHtml = `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#f4f7f6">
        <div style="text-align:center;padding:32px 24px;background:linear-gradient(135deg,#008f37,#00b84a);border-radius:16px 16px 0 0">
          <h1 style="color:white;margin:0;font-size:22px;font-weight:600">Employee Portal Access</h1>
          <p style="color:rgba(255,255,255,0.85);margin:8px 0 0;font-size:14px">Your ${orgName} Account Has Been Created</p>
        </div>
        <div style="padding:32px;background:white;border-radius:0 0 16px 16px;box-shadow:0 2px 8px rgba(0,0,0,0.06)">
          <p style="font-size:15px;color:#1f2937;margin:0 0 16px">Dear <strong style="color:#008f37">${fullName}</strong>,</p>
          <p style="font-size:14px;color:#4b5563;line-height:1.6;margin:0 0 20px">
            Your organization, <strong>${orgName}</strong>, has registered you for employee transport services on the Mondford Transport platform. Please find your login credentials below:
          </p>
          <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin:0 0 20px">
            <table style="width:100%;border-collapse:collapse">
              <tr><td style="padding:6px 0;font-size:13px;color:#4b5563;width:40%">Organization:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937">${orgName}</td></tr>
              <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">Organization Code:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937;letter-spacing:1px">${orgCode}</td></tr>
              <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">Email Address:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937">${email}</td></tr>
              <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">Password:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937;font-family:monospace">${password}</td></tr>
            </table>
          </div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px 16px;margin:0 0 20px">
            <p style="margin:0;font-size:13px;color:#64748b"><strong style="color:#1f2937">Login Portal:</strong> <a href="${getAppUrl()}/org/login" style="color:#008f37;text-decoration:none;font-weight:500">${getAppUrl()}/org/login</a></p>
          </div>
          <p style="font-size:13px;color:#6b7280;line-height:1.5;margin:0 0 16px">
            For security reasons, we recommend changing your password after your first login. If you have any questions, please contact your organization administrator.
          </p>
          <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0" />
          <p style="font-size:12px;color:#9ca3af;text-align:center;margin:0">
            Mondford Transport &bull; Your Trusted Transport Partner<br />
            This is an automated message, please do not reply directly.
          </p>
        </div>
      </div>
    `
    try { await sendEmail({ to: email, subject: `Welcome to Mondford Transport – Your ${orgName} Employee Portal`, html: emailHtml }) } catch (e: any) { functions.logger.error('Failed to send employee creation email:', e) }
    if (phone) {
      try { await sendSms(phone, `Mondford Transport: Your ${orgName} employee portal account has been created. Org Code: ${orgCode}, Email: ${email}, Password: ${password}. Login at ${getAppUrl()}/org/login. Please keep this information secure.`) } catch (e: any) { functions.logger.error('Failed to send employee creation SMS:', e) }
    }
    return { success: true, uid, password }
  } catch (err: any) {
    functions.logger.error('createEmployeeUser error:', err)
    if (err.code === 'auth/email-already-exists') {
      throw new functions.https.HttpsError('already-exists', 'An account with this email already exists.')
    }
    throw new functions.https.HttpsError('internal', err.message || 'Failed to create employee user.')
  }
})

export const createOrgAdminUser = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { orgId, email, fullName, phone, password: customPassword } = data
  if (!orgId || !email || !fullName) {
    throw new functions.https.HttpsError('invalid-argument', 'orgId, email, and fullName are required')
  }

  const password = customPassword || (Math.random().toString(36).slice(-10) + Math.random().toString(10).slice(-4))

  const userRecord = await admin.auth().createUser({
    email,
    password,
    displayName: fullName,
  })

  await db.collection('users').doc(userRecord.uid).set({
    uid: userRecord.uid,
    email,
    role: 'admin',
    displayName: fullName,
    orgId,
    isActive: true,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdBy: 'admin',
  })

  let orgCode = orgId
  let orgName = 'Your Organization'
  const orgSnap = await db.collection('organizations').doc(orgId).get()
  if (orgSnap.exists) {
    const orgData = orgSnap.data()!
    if (orgData.uniqueId) orgCode = orgData.uniqueId
    if (orgData.name) orgName = orgData.name
  }

  const emailHtml = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#f4f7f6">
      <div style="text-align:center;padding:32px 24px;background:linear-gradient(135deg,#008f37,#00b84a);border-radius:16px 16px 0 0">
        <img src="${getAppUrl()}/favicon.svg" alt="Mondford Transport" style="height:48px;margin-bottom:12px" onerror="this.style.display='none'" />
        <h1 style="color:white;margin:0;font-size:22px;font-weight:600">Welcome to Mondford Transport</h1>
        <p style="color:rgba(255,255,255,0.85);margin:8px 0 0;font-size:14px">Your Organization Admin Account Has Been Created</p>
      </div>
      <div style="padding:32px;background:white;border-radius:0 0 16px 16px;box-shadow:0 2px 8px rgba(0,0,0,0.06)">
        <p style="font-size:15px;color:#1f2937;margin:0 0 16px">Dear <strong style="color:#008f37">${fullName}</strong>,</p>
        <p style="font-size:14px;color:#4b5563;line-height:1.6;margin:0 0 20px">
          We are pleased to inform you that you have been registered as an <strong>Organization Administrator</strong> for <strong>${orgName}</strong> on the Mondford Transport platform. Below are your account details:
        </p>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin:0 0 20px">
          <table style="width:100%;border-collapse:collapse">
            <tr><td style="padding:6px 0;font-size:13px;color:#4b5563;width:40%">Organization:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937">${orgName}</td></tr>
            <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">Organization Code:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937;letter-spacing:1px">${orgCode}</td></tr>
            <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">Email Address:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937">${email}</td></tr>
            <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">Password:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937;font-family:monospace">${password}</td></tr>
          </table>
        </div>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px 16px;margin:0 0 20px">
          <p style="margin:0;font-size:13px;color:#64748b"><strong style="color:#1f2937">Login Portal:</strong> <a href="${getAppUrl()}/org/login" style="color:#008f37;text-decoration:none;font-weight:500">${getAppUrl()}/org/login</a></p>
        </div>
        <p style="font-size:13px;color:#6b7280;line-height:1.5;margin:0 0 16px">
          For security reasons, we recommend changing your password after your first login. If you did not expect this email or believe this was sent in error, please contact our support team immediately.
        </p>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0" />
        <p style="font-size:12px;color:#9ca3af;text-align:center;margin:0">
          Mondford Transport &bull; Your Trusted Transport Partner<br />
          This is an automated message, please do not reply directly.
        </p>
      </div>
    </div>
  `
  try { await sendEmail({ to: email, subject: `Welcome to Mondford Transport – Your ${orgName} Admin Account`, html: emailHtml }) } catch (e: any) { functions.logger.error('Failed to send org admin creation email:', e) }
  if (phone) {
    await sendSms(phone, `Mondford Transport: Your admin account for ${orgName} has been created. Org Code: ${orgCode}, Email: ${email}, Password: ${password}. Login at ${getAppUrl()}/org/login. Please keep this information secure.`)
  }
  return { success: true, uid: userRecord.uid, password }
})

export const createDriverUser = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { orgId, email, fullName, phone, licenseNumber, password: customPassword, driverId } = data
  if (!email || !fullName) {
    throw new functions.https.HttpsError('invalid-argument', 'email and fullName are required')
  }

  const password = customPassword || 'driver123'

  let uid: string
  try {
    const existingUser = await admin.auth().getUserByEmail(email)
    uid = existingUser.uid
    await admin.auth().updateUser(uid, { password, displayName: fullName })
  } catch (err: any) {
    if (err.code !== 'auth/user-not-found') throw err
    const userRecord = await admin.auth().createUser({ email, password, displayName: fullName })
    uid = userRecord.uid
  }

  await db.collection('users').doc(uid).set({
    uid,
    email,
    role: 'driver',
    displayName: fullName,
    orgId: orgId || null,
    driverId: driverId || null,
    phone: phone || '',
    isActive: true,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdBy: 'admin',
  }, { merge: true })

  if (driverId) {
    await db.collection('drivers').doc(driverId).update({ uid })
  }

  let orgCode = orgId
  const orgSnap = await db.collection('organizations').doc(orgId).get()
  if (orgSnap.exists && orgSnap.data()?.uniqueId) {
    orgCode = orgSnap.data()!.uniqueId
  }

  const emailHtml = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#f4f7f6">
      <div style="text-align:center;padding:32px 24px;background:linear-gradient(135deg,#008f37,#00b84a);border-radius:16px 16px 0 0">
        <h1 style="color:white;margin:0;font-size:22px;font-weight:600">Your Driver Portal Login</h1>
        <p style="color:rgba(255,255,255,0.85);margin:8px 0 0;font-size:14px">Your Driver Account Has Been Created</p>
      </div>
      <div style="padding:32px;background:white;border-radius:0 0 16px 16px;box-shadow:0 2px 8px rgba(0,0,0,0.06)">
        <p style="font-size:15px;color:#1f2937;margin:0 0 16px">Dear <strong style="color:#008f37">${fullName}</strong>,</p>
        <p style="font-size:14px;color:#4b5563;line-height:1.6;margin:0 0 20px">
          Your driver account has been created for the Mondford Transport platform. Please find your login credentials below:
        </p>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin:0 0 20px">
          <table style="width:100%;border-collapse:collapse">
            <tr><td style="padding:6px 0;font-size:13px;color:#4b5563;width:40%">Email Address:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937">${email}</td></tr>
            <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">Password:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937;font-family:monospace">${password}</td></tr>
          </table>
        </div>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px 16px;margin:0 0 20px">
          <p style="margin:0;font-size:13px;color:#64748b"><strong style="color:#1f2937">Login Portal:</strong> <a href="${getAppUrl()}/driver" style="color:#008f37;text-decoration:none;font-weight:500">${getAppUrl()}/driver</a></p>
        </div>
        <p style="font-size:13px;color:#6b7280;line-height:1.5;margin:0 0 16px">
          For security reasons, we recommend changing your password after your first login. If you have any questions, please contact your organization administrator.
        </p>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0" />
        <p style="font-size:12px;color:#9ca3af;text-align:center;margin:0">
          Mondford Transport &bull; Your Trusted Transport Partner<br />
          This is an automated message, please do not reply directly.
        </p>
      </div>
    </div>
  `
  try { await sendEmail({ to: email, subject: 'Your Driver Portal Login — Mondford Transport', html: emailHtml }) } catch (e: any) { functions.logger.error('Failed to send driver creation email:', e) }
  if (phone) {
    const smsCreds = await getSMSSettings()
    if (smsCreds) {
      const msg = `Mondford Transport: Your driver portal account has been created. Email: ${email}, Password: ${password}. Login at ${getAppUrl()}/driver. Please keep this information secure.`
      try {
        const smsRes = await fetch('https://api.hubtel.com/v1/messages/send', {
          method: 'POST',
          headers: {
            'Authorization': basicAuth(smsCreds.clientId, smsCreds.clientSecret),
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({ From: smsCreds.senderName, To: phone, Content: msg, RegisteredDelivery: true }),
        })
        if (!smsRes.ok) {
          const errText = await smsRes.text()
          functions.logger.error('Hubtel SMS error (createDriverUser):', smsRes.status, errText)
        }
      } catch (e: any) { functions.logger.error('Failed to send driver creation SMS:', e) }
    } else {
      functions.logger.warn('SMS settings not configured — cannot send driver creation SMS.')
    }
  } else {
    functions.logger.warn('Driver has no phone number — cannot send SMS.')
  }
  return { success: true, uid, password }
})

export const scanQRCode = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { qrId, employeeId } = data
  if (!qrId || !employeeId) {
    throw new functions.https.HttpsError('invalid-argument', 'qrId and employeeId are required')
  }

  const qrSnap = await db.collection('qr_codes').doc(qrId).get()
  if (!qrSnap.exists) {
    throw new functions.https.HttpsError('not-found', 'QR code not found or has expired.')
  }

  const qr = qrSnap.data()!
  const today = new Date().toISOString().split('T')[0]

  if (qr.date !== today) {
    throw new functions.https.HttpsError('failed-precondition', 'This QR code is for a different date.')
  }

  if (qr.isUsed) {
    throw new functions.https.HttpsError('already-exists', 'This QR code has already been used.')
  }

  const empSnap = await db.collection('employees').doc(employeeId).get()
  if (!empSnap.exists) {
    throw new functions.https.HttpsError('not-found', 'Employee not found.')
  }

  // Check if already marked today
  const existingAtt = await db.collection('attendance')
    .where('staffId', '==', employeeId)
    .where('date', '==', today)
    .limit(1)
    .get()

  if (!existingAtt.empty) {
    throw new functions.https.HttpsError('already-exists', 'Attendance already marked for today.')
  }

  const empData = empSnap.data()!

  // Mark QR as used
  await qrSnap.ref.update({
    isUsed: true,
    scannedBy: employeeId,
    scannedAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  // Mark attendance with full employee details for driver reference
  const attRef = await db.collection('attendance').add({
    staffId: employeeId,
    staffEmail: empData.email || '',
    staffName: empData.fullName || '',
    staffPhone: empData.phone || '',
    staffAddress: empData.homeAddress || '',
    orgId: qr.orgId || '',
    date: today,
    status: 'Present',
    markedAt: admin.firestore.FieldValue.serverTimestamp(),
    scannedViaQr: true,
    markedViaQR: true,
    qrCodeId: qrId,
    driverId: qr.driverId || '',
  })

  // Auto-generate new QR code for next employee
  const newCode = Math.random().toString(36).substring(2, 15) + Date.now().toString(36)
  const newQrRef = await db.collection('qr_codes').add({
    driverId: qr.driverId,
    orgId: qr.orgId,
    date: today,
    code: newCode,
    isUsed: false,
    scannedBy: null,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  return {
    success: true,
    attendanceId: attRef.id,
    newQrId: newQrRef.id,
    newCode,
  }
})

export const resendDriverCredentials = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { driverId } = data
  if (!driverId) {
    throw new functions.https.HttpsError('invalid-argument', 'driverId is required')
  }

  const driverSnap = await db.collection('drivers').doc(driverId).get()
  if (!driverSnap.exists) {
    throw new functions.https.HttpsError('not-found', 'Driver not found.')
  }

  const driver = driverSnap.data()!
  const { email, fullName, phone } = driver

  if (!email) {
    throw new functions.https.HttpsError('invalid-argument', 'Driver has no email address.')
  }

  const password = 'driver123'

  const userQuery = await db.collection('users').where('email', '==', email).limit(1).get()
  let uid: string
  if (userQuery.empty) {
    const userRecord = await admin.auth().createUser({ email, password, displayName: fullName })
    uid = userRecord.uid
    await db.collection('users').doc(uid).set({
      uid, email, role: 'driver', displayName: fullName,
      orgId: driver.orgId || null, phone: phone || '', isActive: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(), createdBy: 'admin',
    })
    await driverSnap.ref.update({ uid })
  } else {
    uid = userQuery.docs[0].id
    await admin.auth().updateUser(uid, { password })
  }

  const emailHtml = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#f4f7f6">
      <div style="text-align:center;padding:32px 24px;background:linear-gradient(135deg,#008f37,#00b84a);border-radius:16px 16px 0 0">
        <h1 style="color:white;margin:0;font-size:22px;font-weight:600">Driver Portal Credentials Reset</h1>
        <p style="color:rgba(255,255,255,0.85);margin:8px 0 0;font-size:14px">Your Login Credentials Have Been Updated</p>
      </div>
      <div style="padding:32px;background:white;border-radius:0 0 16px 16px;box-shadow:0 2px 8px rgba(0,0,0,0.06)">
        <p style="font-size:15px;color:#1f2937;margin:0 0 16px">Dear <strong style="color:#008f37">${fullName}</strong>,</p>
        <p style="font-size:14px;color:#4b5563;line-height:1.6;margin:0 0 20px">
          Your driver portal login credentials have been reset. Please use the credentials below to log in:
        </p>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin:0 0 20px">
          <table style="width:100%;border-collapse:collapse">
            <tr><td style="padding:6px 0;font-size:13px;color:#4b5563;width:40%">Email Address:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937">${email}</td></tr>
            <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">New Password:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937;font-family:monospace">${password}</td></tr>
          </table>
        </div>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px 16px;margin:0 0 20px">
          <p style="margin:0;font-size:13px;color:#64748b"><strong style="color:#1f2937">Login Portal:</strong> <a href="${getAppUrl()}/driver" style="color:#008f37;text-decoration:none;font-weight:500">${getAppUrl()}/driver</a></p>
        </div>
        <p style="font-size:13px;color:#6b7280;line-height:1.5;margin:0 0 16px">
          For security reasons, we recommend changing your password after your first login.
        </p>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0" />
        <p style="font-size:12px;color:#9ca3af;text-align:center;margin:0">
          Mondford Transport &bull; Your Trusted Transport Partner<br />
          This is an automated message, please do not reply directly.
        </p>
      </div>
    </div>
  `
  try { await sendEmail({ to: email, subject: 'Your Driver Portal Credentials Have Been Reset — Mondford Transport', html: emailHtml }) } catch (e: any) { functions.logger.error('Failed to send driver reset email:', e) }
  if (phone) {
    const smsCreds = await getSMSSettings()
    if (smsCreds) {
      const msg = `Mondford Transport: Your driver login credentials have been reset. Email: ${email}, New Password: ${password}. Login at ${getAppUrl()}/driver. Please keep this information secure.`
      try {
        const smsRes = await fetch('https://api.hubtel.com/v1/messages/send', {
          method: 'POST',
          headers: {
            'Authorization': basicAuth(smsCreds.clientId, smsCreds.clientSecret),
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({ From: smsCreds.senderName, To: phone, Content: msg, RegisteredDelivery: true }),
        })
        if (!smsRes.ok) {
          const errText = await smsRes.text()
          functions.logger.error('Hubtel SMS error (resendDriverCredentials):', smsRes.status, errText)
        }
      } catch (e: any) { functions.logger.error('Failed to send driver reset SMS:', e) }
    } else {
      functions.logger.warn('SMS settings not configured — cannot send driver reset SMS.')
    }
  } else {
    functions.logger.warn('Driver has no phone number — cannot send SMS.')
  }

  return { success: true, password }
})
export const syncAllDrivers = functions.https.onCall(async (_dataOrRequest) => {
  const driversSnap = await db.collection('drivers').get()
  const results: string[] = []
  const defaultPassword = 'driver123'

  for (const driverDoc of driversSnap.docs) {
    const driver = driverDoc.data()
    const email = driver.email
    const fullName = driver.fullName
    const phone = driver.phone
    const orgId = driver.orgId

    if (!email) {
      results.push(`Skipped ${fullName}: No email`)
      continue
    }

    try {
      let userRecord
      try {
        userRecord = await admin.auth().getUserByEmail(email)
        await admin.auth().updateUser(userRecord.uid, { password: defaultPassword })
        results.push(`Updated ${email}: Password reset`)
      } catch (err: any) {
        if (err.code === 'auth/user-not-found') {
          userRecord = await admin.auth().createUser({
            email,
            password: defaultPassword,
            displayName: fullName,
          })
          results.push(`Created ${email}: New account`)
        } else {
          throw err
        }
      }

      // Sync to users collection
      await db.collection('users').doc(userRecord.uid).set({
        uid: userRecord.uid,
        email,
        role: 'driver',
        displayName: fullName,
        orgId: orgId || null,
        phone: phone || '',
        isActive: true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true })

      // Link back to driver doc
      await driverDoc.ref.update({ uid: userRecord.uid })

      // Send SMS
      if (phone) {
        const smsCreds = await getSMSSettings()
        if (smsCreds) {
          const msg = `Mondford Transport: Your driver portal login is ready. Email: ${email}, Password: ${defaultPassword}. Login at ${getAppUrl()}/driver`
          try {
            await fetch('https://api.hubtel.com/v1/messages/send', {
              method: 'POST',
              headers: {
                'Authorization': basicAuth(smsCreds.clientId, smsCreds.clientSecret),
                'Content-Type': 'application/json',
                'Accept': 'application/json',
              },
              body: JSON.stringify({ From: smsCreds.senderName, To: phone, Content: msg, RegisteredDelivery: true }),
            })
          } catch {}
        }
      }
    } catch (err: any) {
      results.push(`Error ${email}: ${err.message}`)
    }
  }

  return { success: true, results }
})

export const updateUserCredentials = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { uid, email, phone, password, role } = data
  if (!uid || !password) {
    throw new functions.https.HttpsError('invalid-argument', 'uid and password are required')
  }

  await admin.auth().updateUser(uid, { password })

  const portalLabel = role === 'driver' ? 'Driver' : 'Staff'
  const portalUrl = role === 'driver' ? `${getAppUrl()}/driver` : `${getAppUrl()}/org/login`
  const displayName = role === 'driver' ? 'Driver' : 'Employee'

  // Send email notification
  if (email) {
    const emailHtml = `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#f4f7f6">
        <div style="text-align:center;padding:32px 24px;background:linear-gradient(135deg,#008f37,#00b84a);border-radius:16px 16px 0 0">
          <h1 style="color:white;margin:0;font-size:22px;font-weight:600">${portalLabel} Portal Credentials Updated</h1>
          <p style="color:rgba(255,255,255,0.85);margin:8px 0 0;font-size:14px">Your Login Credentials Have Been Reset</p>
        </div>
        <div style="padding:32px;background:white;border-radius:0 0 16px 16px;box-shadow:0 2px 8px rgba(0,0,0,0.06)">
          <p style="font-size:15px;color:#1f2937;margin:0 0 16px">Dear ${displayName},</p>
          <p style="font-size:14px;color:#4b5563;line-height:1.6;margin:0 0 20px">
            Your login credentials for the Mondford Transport ${portalLabel.toLowerCase()} portal have been reset. Please use the credentials below to log in:
          </p>
          <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin:0 0 20px">
            <table style="width:100%;border-collapse:collapse">
              <tr><td style="padding:6px 0;font-size:13px;color:#4b5563;width:40%">Email Address:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937">${email}</td></tr>
              <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">New Password:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937;font-family:monospace">${password}</td></tr>
            </table>
          </div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px 16px;margin:0 0 20px">
            <p style="margin:0;font-size:13px;color:#64748b"><strong style="color:#1f2937">Login Portal:</strong> <a href="${portalUrl}" style="color:#008f37;text-decoration:none;font-weight:500">${portalUrl}</a></p>
          </div>
          <p style="font-size:13px;color:#6b7280;line-height:1.5;margin:0 0 16px">
            For security reasons, we recommend changing your password after your first login.
          </p>
          <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0" />
          <p style="font-size:12px;color:#9ca3af;text-align:center;margin:0">
            Mondford Transport &bull; Your Trusted Transport Partner<br />
            This is an automated message, please do not reply directly.
          </p>
        </div>
      </div>
    `
    try { await sendEmail({ to: email, subject: `Your ${portalLabel} Portal Credentials Have Been Updated — Mondford Transport`, html: emailHtml }) } catch (e: any) { functions.logger.error('Failed to send credential update email:', e) }
  }

  if (phone) {
    const smsCreds = await getSMSSettings()
    if (smsCreds) {
      const msg = `Mondford Transport: Your ${portalLabel.toLowerCase()} portal password has been updated. Email: ${email}, New Password: ${password}. Login at ${portalUrl}. Please keep this information secure.`
      try {
        await fetch('https://api.hubtel.com/v1/messages/send', {
          method: 'POST',
          headers: {
            'Authorization': basicAuth(smsCreds.clientId, smsCreds.clientSecret),
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({ From: smsCreds.senderName, To: phone, Content: msg, RegisteredDelivery: true }),
        })
      } catch { functions.logger.error('Failed to send SMS for credential update') }
    }
  }

  return { success: true }
})

/* ─── Admin Chat Conversation ─── */
export const createAdminConversation = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { orgId, orgName } = data

  if (!orgId || !orgName) {
    throw new functions.https.HttpsError('invalid-argument', 'orgId and orgName are required')
  }

  // If an active conversation already exists for this org, return it
  const existing = await db.collection('admin_conversations')
    .where('orgId', '==', orgId)
    .where('status', '==', 'active')
    .limit(1)
    .get()

  if (!existing.empty) {
    return { id: existing.docs[0].id, existing: true }
  }

  // Look up the super admin's UID
  const usersSnap = await db.collection('users').where('role', '==', 'super_admin').limit(1).get()
  const superAdminId = usersSnap.empty ? '' : usersSnap.docs[0].id

  const ref = await db.collection('admin_conversations').add({
    orgId,
    orgName,
    superAdminId,
    superAdminName: 'Super Admin',
    lastMessage: '',
    lastMessageAt: admin.firestore.FieldValue.serverTimestamp(),
    lastMessageBy: '',
    unreadOrg: 0,
    unreadSuper: 0,
    status: 'active',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  return { id: ref.id, existing: false }
})

/* ─── Admin Chat Message ─── */
export const sendAdminChatMessage = functions.https.onCall(async (dataOrRequest) => {
  const data = (dataOrRequest as any).data || dataOrRequest
  const { conversationId, senderId, senderName, senderRole, text, messageType, edited, editedAt, deletedAt, reactions, readBy, serviceRequest, replyTo } = data

  if (!conversationId || !senderId || !senderName) {
    throw new functions.https.HttpsError('invalid-argument', 'conversationId, senderId, and senderName are required')
  }

  const ref = await db.collection('admin_chat_messages').add({
    conversationId,
    senderId,
    senderName,
    senderRole: senderRole || 'org_admin',
    text: text || '',
    messageType: messageType || 'text',
    edited: edited || false,
    editedAt: editedAt || null,
    deletedAt: deletedAt || null,
    reactions: reactions || {},
    readBy: readBy || [],
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    serviceRequest: serviceRequest || null,
    replyTo: replyTo || null,
  })

  // Update conversation last message
  await db.collection('admin_conversations').doc(conversationId).update({
    lastMessage: text || (messageType === 'service_request' ? 'Service request' : ''),
    lastMessageAt: admin.firestore.FieldValue.serverTimestamp(),
    lastMessageBy: senderName,
  })

  // Increment the other party's unread count
  const convSnap = await db.collection('admin_conversations').doc(conversationId).get()
  if (convSnap.exists) {
    const conv = convSnap.data()!
    if (senderRole === 'org_admin') {
      await convSnap.ref.update({ unreadSuper: admin.firestore.FieldValue.increment(1) })
    } else {
      await convSnap.ref.update({ unreadOrg: admin.firestore.FieldValue.increment(1) })
    }
  }

  return { id: ref.id }
})

/* ─── Scheduled Tasks ─── */
export const scheduleSubscriptionTasks = v1.pubsub.schedule('0 6 * * *').timeZone('Africa/Accra').onRun(async () => {
  const today = new Date()
  const todayStr = today.toISOString().split('T')[0]
  const trialDays = await getTrialDays()
  const results: string[] = []

  const paidSubsSnap = await db.collection('subscriptions')
    .where('status', '==', 'active')
    .where('paymentStatus', '==', 'paid')
    .get()

  let expiredCount = 0
  for (const doc of paidSubsSnap.docs) {
    const sub = doc.data()
    if (sub.endDate && sub.endDate < todayStr) {
      await doc.ref.update({ status: 'expired', updatedAt: admin.firestore.FieldValue.serverTimestamp() })
      expiredCount++
      results.push(`Expired subscription ${doc.id} for org ${sub.orgId}`)
    }
  }

  const sevenDayStr = new Date(today.getTime() + 7 * 86400000).toISOString().split('T')[0]
  const oneDayStr = new Date(today.getTime() + 86400000).toISOString().split('T')[0]

  for (const doc of paidSubsSnap.docs) {
    const sub = doc.data()
    if (sub.endDate !== sevenDayStr && sub.endDate !== oneDayStr) continue
    const orgSnap = await db.collection('organizations').doc(sub.orgId).get()
    if (!orgSnap.exists) continue
    const org = orgSnap.data()!
    const isOneDay = sub.endDate === oneDayStr
    const bg = isOneDay ? '#dc2626' : '#008f37'
    const title = isOneDay ? '⚠️ Subscription Expiring Tomorrow' : 'Subscription Renewal Reminder'
    const msg = isOneDay
      ? `Your <strong>${sub.planName}</strong> subscription expires <strong>tomorrow</strong>. Renew immediately.`
      : `Your <strong>${sub.planName}</strong> subscription expires in <strong>7 days</strong>.`
    const smsText = isOneDay
      ? `Mondford Transport URGENT: Your ${sub.planName} subscription expires TOMORROW. Renew now at ${getAppUrl()}/org/dashboard/subscription`
      : `Mondford Transport: Your ${sub.planName} subscription expires in 7 days. Renew at ${getAppUrl()}/org/dashboard/subscription`
    const emailHtml = `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#f9fafb">
        <div style="text-align:center;padding:24px;background:${bg};border-radius:12px 12px 0 0">
          <h1 style="color:white;margin:0;font-size:20px">${title}</h1>
        </div>
        <div style="padding:32px;background:white;border-radius:0 0 12px 12px">
          <p style="font-size:14px;color:#374151">Dear <strong>${org.name || 'Valued Customer'}</strong>,</p>
          <p style="font-size:14px;color:#6b7280">${msg} Renew on ${formatDate(sub.endDate)}.</p>
          <div style="text-align:center;margin:24px 0">
            <a href="${getAppUrl()}/org/dashboard/subscription" style="display:inline-block;padding:12px 24px;background:${bg};color:white;text-decoration:none;border-radius:8px;font-weight:600">Renew Now</a>
          </div>
        </div>
      </div>`
    try { await sendEmail({ to: org.contactEmail, subject: `Subscription ${isOneDay ? 'Expiring' : 'Renewal'} Reminder`, html: emailHtml }) } catch (e: any) { functions.logger.error('Failed to send reminder:', e) }
    if (org.contactPhone) { await sendSms(org.contactPhone, smsText) }
    results.push(`${isOneDay ? '1-day' : '7-day'} reminder sent for sub ${doc.id}`)
  }

  const allOrgs = await db.collection('organizations').get()
  for (const orgDoc of allOrgs.docs) {
    const org = orgDoc.data()
    if (org.uniqueId || !org.createdAt) continue
    const created = org.createdAt.toDate ? org.createdAt.toDate() : new Date(org.createdAt)
    const trialEnd = new Date(created.getTime() + trialDays * 86400000)
    if (today > trialEnd) {
      const pendingSubs = await db.collection('subscriptions')
        .where('orgId', '==', orgDoc.id)
        .where('paymentStatus', '==', 'unpaid')
        .get()
      if (pendingSubs.size > 0) {
        // Keep pending subs alive — org can still pay to activate.
        // The bus and driver remain assigned to this org until payment or cancellation.
        results.push(`Kept pending trial sub for org ${orgDoc.id} — awaiting payment`)
      }
    }
  }

  /* ─── Auto-delete chats 7 days after plan ends ─── */
  const graceDate = new Date(today.getTime() - 7 * 86400000)
  const graceStr = graceDate.toISOString().split('T')[0]
  const expiredSubs = await db.collection('subscriptions')
    .where('status', '==', 'expired')
    .get()

  for (const subDoc of expiredSubs.docs) {
    const sub = subDoc.data()
    if (!sub.endDate || sub.endDate >= graceStr) continue
    // Find the admin conversation for this org
    const convSnap = await db.collection('admin_conversations')
      .where('orgId', '==', sub.orgId)
      .where('status', '==', 'active')
      .limit(1)
      .get()
    if (convSnap.empty) continue
    const convId = convSnap.docs[0].id
    // Delete all chat messages
    const msgsSnap = await db.collection('admin_chat_messages')
      .where('conversationId', '==', convId)
      .get()
    const batch = db.batch()
    msgsSnap.docs.forEach(m => batch.delete(m.ref))
    batch.delete(convSnap.docs[0].ref)
    await batch.commit()
    results.push(`Deleted chat ${convId} for org ${sub.orgId} (plan ended ${sub.endDate})`)
  }

  functions.logger.info('Scheduled subscription tasks completed', { results })
  return null
})
