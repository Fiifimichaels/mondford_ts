import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth'
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage'
import { auth, storage } from '../../firebase'
import {
  type HireServiceData,
  type SubscriptionPlanData,
  type SubPlanData,
  createOrganization,
  createUserRecord,
  createSubscription,
  getAllDrivers,
  updateDriver,
  getOrganizationByEmail,
  getOrganizationById,
  getSubscriptionsByOrg
} from '../../services/firestore'
import { createHubtelPayment, getHubtelSettings, sendBookingEmail, sendHubtelSMS } from '../../services/hubtel'

export interface RegisterStepProps {
  selectedPlan: (SubscriptionPlanData & { id: string }) | null
  selectedSubPlan: (SubPlanData & { id: string }) | null
  selectedBus: (HireServiceData & { id: string }) | null
  billingPeriod: number
  totalPrice: number
  onBack: () => void
  onRegisterSuccess: (payLater: boolean, orgId: string) => void
}

export default function RegisterStep({
  selectedPlan,
  selectedSubPlan,
  selectedBus,
  billingPeriod,
  totalPrice,
  onBack,
  onRegisterSuccess,
}: RegisterStepProps) {
  const navigate = useNavigate()
  const [isPayingNow, setIsPayingNow] = useState(false)
  const [isPayingLater, setIsPayingLater] = useState(false)
  const [regLoading, setRegLoading] = useState(false)
  const [regError, setRegError] = useState('')
  const [loginMode, setLoginMode] = useState(false)
  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [regForm, setRegForm] = useState({ orgName: '', email: '', password: '', phone: '', address: '', employeeCount: '' })
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState('')

  const periodLabel: Record<number, string> = { 1: 'Monthly', 3: 'Quarterly', 6: 'Half Year', 12: 'Yearly' }
  const getPeriodLabel = (m: number) => periodLabel[m] || `${m} Months`
  const formatPrice = (price: number) => `GH₵ ${price.toLocaleString()}`

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setRegError('')
    setRegLoading(true)
    try {
      await signInWithEmailAndPassword(auth, loginForm.email, loginForm.password)
      navigate('/org/admin/dashboard')
    } catch (err: any) {
      setRegError(err.message)
    } finally {
      setRegLoading(false)
    }
  }

  const handleRegister = async (e: React.FormEvent | React.MouseEvent, payLater: boolean = false) => {
    e.preventDefault()
    if (isPayingNow || isPayingLater || regLoading) return
    setRegError('')
    if (payLater) {
      setIsPayingLater(true)
    } else {
      setIsPayingNow(true)
    }
    
    let orgRefId = ''
    try {
      // Check if email already registered with an expired org
      const existingOrg = await getOrganizationByEmail(regForm.email)
      if (existingOrg) {
        const subs = await getSubscriptionsByOrg(existingOrg.id)
        const hasActive = subs.some(s => s.status === 'active' && s.paymentStatus === 'paid')
        if (!hasActive) {
          const created = existingOrg.createdAt?.toDate ? existingOrg.createdAt.toDate() : new Date(existingOrg.createdAt as any)
          const trialEnd = new Date(created); trialEnd.setDate(trialEnd.getDate() + 3)
          if (Date.now() > trialEnd.getTime()) {
            setRegError('This email is already registered with an organization whose subscription and trial period have ended. Please log in and renew your subscription instead of creating a new account.')
            setIsPayingNow(false)
            setIsPayingLater(false)
            return
          }
        }
      }

      const cred = await createUserWithEmailAndPassword(auth, regForm.email, regForm.password)

      let logoUrl = ''
      if (logoFile) {
        try {
          const storageRef = ref(storage, `org_logos/${Date.now()}_${logoFile.name}`)
          const snap = await uploadBytes(storageRef, logoFile)
          logoUrl = await getDownloadURL(snap.ref)
        } catch (uploadErr) {
          console.error('Logo upload failed (continuing registration without logo):', uploadErr)
        }
      }

      const orgRef = await createOrganization({
        name: regForm.orgName,
        address: regForm.address,
        contactEmail: regForm.email,
        contactPhone: regForm.phone,
        employeeCount: parseInt(regForm.employeeCount, 10) || 0,
        adminUid: cred.user.uid,
        logoUrl: logoUrl || undefined,
        isActive: true,
      })
      orgRefId = orgRef.id
      await createUserRecord({
        uid: cred.user.uid,
        email: regForm.email,
        role: 'admin',
        displayName: regForm.orgName,
        createdBy: cred.user.uid,
        orgId: orgRefId,
      })
      const endDate = new Date()
      endDate.setMonth(endDate.getMonth() + (selectedPlan?.durationMonths || 1))
      await createSubscription({
        orgId: orgRefId,
        planId: selectedPlan?.id || '',
        planName: selectedPlan?.name || '',
        busId: selectedBus?.id || '',
        busName: selectedBus?.title || '',
        seats: selectedSubPlan?.seatCapacity || selectedBus?.capacity || 0,
        totalAmount: totalPrice,
        durationMonths: selectedPlan?.durationMonths || 1,
        startDate: new Date().toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0],
        status: 'pending',
        paymentStatus: 'unpaid',
        subPlanId: selectedSubPlan?.id,
      })

      // Send welcome notification to the newly registered org admin
      try {
        const createdOrg = await getOrganizationById(orgRefId)
        const orgCode = createdOrg?.uniqueId || orgRefId
        const loginUrl = `${window.location.origin}/org/login`
        await sendBookingEmail({
          to: regForm.email,
          subject: `Welcome to Mondford Transport – Your ${regForm.orgName} Admin Account`,
          html: `
            <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#f4f7f6">
              <div style="text-align:center;padding:32px 24px;background:linear-gradient(135deg,#008f37,#00b84a);border-radius:16px 16px 0 0">
                <h1 style="color:white;margin:0;font-size:22px;font-weight:600">Welcome to Mondford Transport</h1>
                <p style="color:rgba(255,255,255,0.85);margin:8px 0 0;font-size:14px">Your Organization Has Been Registered Successfully</p>
              </div>
              <div style="padding:32px;background:white;border-radius:0 0 16px 16px;box-shadow:0 2px 8px rgba(0,0,0,0.06)">
                <p style="font-size:15px;color:#1f2937;margin:0 0 16px">Dear <strong style="color:#008f37">${regForm.orgName}</strong>,</p>
                <p style="font-size:14px;color:#4b5563;line-height:1.6;margin:0 0 20px">
                  Thank you for registering with Mondford Transport. Your organization account has been created successfully. Below are your account details:
                </p>
                <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin:0 0 20px">
                  <table style="width:100%;border-collapse:collapse">
                    <tr><td style="padding:6px 0;font-size:13px;color:#4b5563;width:40%">Organization:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937">${regForm.orgName}</td></tr>
                    <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">Organization Code:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937;letter-spacing:1px">${orgCode}</td></tr>
                    <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">Email Address:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937">${regForm.email}</td></tr>
                    <tr><td style="padding:6px 0;font-size:13px;color:#4b5563">Password:</td><td style="padding:6px 0;font-size:14px;font-weight:600;color:#1f2937;font-family:monospace">${regForm.password}</td></tr>
                  </table>
                </div>
                <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px 16px;margin:0 0 20px">
                  <p style="margin:0;font-size:13px;color:#64748b"><strong style="color:#1f2937">Login Portal:</strong> <a href="${loginUrl}" style="color:#008f37;text-decoration:none;font-weight:500">${loginUrl}</a></p>
                </div>
                <p style="font-size:13px;color:#6b7280;line-height:1.5;margin:0 0 16px">
                  For security, we recommend changing your password after your first login. If you did not create this account, please contact our support team immediately.
                </p>
                <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0" />
                <p style="font-size:12px;color:#9ca3af;text-align:center;margin:0">
                  Mondford Transport &bull; Your Trusted Transport Partner<br />
                  This is an automated message, please do not reply directly.
                </p>
              </div>
            </div>
          `,
        })
        if (regForm.phone) {
          await sendHubtelSMS({ to: regForm.phone, message: `Mondford Transport: Welcome! Your organization "${regForm.orgName}" has been registered successfully. Org Code: ${orgCode}, Email: ${regForm.email}, Password: ${regForm.password}. Login at ${loginUrl}. Please keep this information secure.` })
        }
      } catch (_e) { /* notification is non-critical */ }

      if (selectedBus?.id) {
        try {
          const allDrivers = await getAllDrivers()
          const linkedDriver = allDrivers.find(d => d.assignedBus === selectedBus!.id && !d.orgId)
          if (linkedDriver?.id) {
            await updateDriver(linkedDriver.id, { orgId: orgRefId })
          }
        } catch (e) {
          console.error('Driver auto-assign failed (non-critical):', e)
        }
      }

      if (!payLater) {
        const hasPayment = await getHubtelSettings()
        if (hasPayment) {
          const bookingId = 'sub_' + orgRefId + '_' + Date.now()
          const config = await createHubtelPayment({
            totalAmount: totalPrice,
            description: `Subscription: ${selectedPlan?.name} - ${selectedSubPlan?.name}`,
            returnUrl: `${window.location.origin}/org/payment-success?orgId=${orgRefId}&email=${encodeURIComponent(regForm.email)}`,
            bookingId,
            customerPhoneNumber: regForm.phone,
          })
          if (config.checkoutUrl) {
            console.log('Redirecting directly to Hubtel checkout URL:', config.checkoutUrl)
            window.location.href = config.checkoutUrl
            return
          }
          if (config.clientReference) {
            if (!(window as any).CheckoutSdk) {
              await new Promise<void>((resolve, reject) => {
                const script = document.createElement('script')
                script.src = 'https://unified-pay.hubtel.com/js/v1/checkout.js'
                script.onload = () => resolve()
                script.onerror = () => reject(new Error('Failed to load Hubtel SDK'))
                document.body.appendChild(script)
              })
            }
            ;(window as any).CheckoutSdk.redirect({
              purchaseInfo: {
                amount: config.totalAmount,
                purchaseDescription: config.description,
                customerPhoneNumber: config.customerPhoneNumber || regForm.phone,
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
            return
          }
        }
        navigate(`/org/payment-success?orgId=${orgRefId}&email=${encodeURIComponent(regForm.email)}`)
      }
    } catch (err: any) {
      setRegError(err.message)
    } finally {
      setIsPayingNow(false)
      setIsPayingLater(false)
    }

    if (payLater && orgRefId) {
      onRegisterSuccess(true, orgRefId)
    }
  }

  // Any loading state blocks both buttons
  const isPending = isPayingNow || isPayingLater || regLoading

  return (
    <>
      <h2>{loginMode ? 'Sign In' : 'Register Your Organization'}</h2>

      <div className="subscribe-summary">
        <p><strong>Plan:</strong> {selectedPlan?.name} ({getPeriodLabel(billingPeriod)})</p>
        <p><strong>Sub-Plan:</strong> {selectedSubPlan?.name} ({selectedSubPlan?.seatCapacity} seats)</p>
        {selectedBus && <p><strong>Bus:</strong> {selectedBus.title}</p>}
        {selectedPlan && selectedPlan.discountPercent > 0 && <p><strong>Discount:</strong> {selectedPlan.discountPercent}%</p>}
        <p className="summary-total"><strong>Total:</strong> {formatPrice(totalPrice)}</p>
      </div>

      {loginMode ? (
        <form className="subscribe-form" onSubmit={handleLogin}>
          {regError && <div className="form-error">{regError}</div>}
          <div className="modal-form-group">
            <label>Email</label>
            <input type="email" required value={loginForm.email}
              onChange={e => setLoginForm(p => ({ ...p, email: e.target.value }))} />
          </div>
          <div className="modal-form-group">
            <label>Password</label>
            <input type="password" required value={loginForm.password}
              onChange={e => setLoginForm(p => ({ ...p, password: e.target.value }))} />
          </div>
          <button type="submit" className="modal-submit" disabled={isPending}>
            {regLoading ? 'Signing in...' : 'Sign In & Pay'}
          </button>
          <p style={{ textAlign: 'center', marginTop: 12, fontSize: '.85rem', color: '#6b7280' }}>
            New organization?{' '}
            <button type="button" className="link-btn" onClick={() => { setLoginMode(false); setRegError('') }}>
              Register here
            </button>
          </p>
        </form>
      ) : (
        <form className="subscribe-form">
          {regError && <div className="form-error">{regError}</div>}
          <div className="form-row">
            <div className="modal-form-group">
              <label>Organization Name *</label>
              <input required value={regForm.orgName}
                onChange={e => setRegForm(p => ({ ...p, orgName: e.target.value }))} />
            </div>
            <div className="modal-form-group">
              <label>Phone *</label>
              <input required value={regForm.phone}
                onChange={e => setRegForm(p => ({ ...p, phone: e.target.value }))} />
            </div>
          </div>
          <div className="modal-form-group">
            <label>Total Number of Employees *</label>
            <select required value={regForm.employeeCount}
              onChange={e => setRegForm(p => ({ ...p, employeeCount: e.target.value }))}
              style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: '.9rem', background: '#fff' }}>
              <option value="">— Select range —</option>
              <option value="1-10">1 - 10</option>
              <option value="11-50">11 - 50</option>
              <option value="51-100">51 - 100</option>
              <option value="101-500">101 - 500</option>
              <option value="501+">500+</option>
            </select>
          </div>
          <div className="modal-form-group">
            <label>Organization Logo</label>
            <input type="file" accept="image/*" onChange={e => {
              const file = e.target.files?.[0]
              if (file) {
                setLogoFile(file)
                setLogoPreview(URL.createObjectURL(file))
              }
            }} style={{ padding: '6px 0' }} />
            {logoPreview && <img src={logoPreview} alt="Preview" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8, marginTop: 8, border: '1px solid #e5e7eb' }} />}
          </div>
          <div className="form-row">
            <div className="modal-form-group">
              <label>Email (will be your login) *</label>
              <input type="email" required value={regForm.email}
                onChange={e => setRegForm(p => ({ ...p, email: e.target.value }))} />
            </div>
            <div className="modal-form-group">
              <label>Password *</label>
              <input type="password" required minLength={6} value={regForm.password}
                onChange={e => setRegForm(p => ({ ...p, password: e.target.value }))} />
            </div>
          </div>
          <div className="modal-form-group">
            <label>Address</label>
            <input value={regForm.address}
              onChange={e => setRegForm(p => ({ ...p, address: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <button type="button" className="modal-submit" disabled={isPayingNow} onClick={e => handleRegister(e, false)}>
              {isPayingNow ? 'Processing...' : `Register & Pay ${formatPrice(totalPrice)}`}
            </button>
            <button type="button" className="modal-submit" disabled={isPayingLater} onClick={e => handleRegister(e, true)}
              style={{ background: '#4b5563' }}>
              {isPayingLater ? 'Processing...' : 'Register & Pay Later'}
            </button>
          </div>
          <p style={{ textAlign: 'center', marginTop: 12, fontSize: '.85rem', color: '#6b7280' }}>
            Already have an account?{' '}
            <button type="button" className="link-btn" onClick={() => { setLoginMode(true); setRegError('') }}>
              Sign in
            </button>
          </p>
        </form>
      )}
      <button className="back-btn" onClick={onBack}>← Back to Bus Selection</button>
    </>
  )
}
