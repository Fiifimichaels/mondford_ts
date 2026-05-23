import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import heroBg from '../../assets/hero.jpg'
import { getSubscriptionsByOrg, getOrganizationById } from '../../services/firestore'

function OrgPaymentSuccess() {
  const params = new URLSearchParams(window.location.search)
  const orgId = params.get('orgId')
  params.get('email')

  const [status, setStatus] = useState<'loading' | 'paid' | 'pending' | 'failed' | 'empty'>('loading')
  const [org, setOrg] = useState<any>(null)
  const [latestSub, setLatestSub] = useState<any>(null)

  useEffect(() => {
    if (!orgId) { setStatus('empty'); return }
    const check = async () => {
      try {
        const [subs, orgData] = await Promise.all([
          getSubscriptionsByOrg(orgId),
          getOrganizationById(orgId)
        ])
        setOrg(orgData)
        
        const latest = subs.sort((a: any, b: any) => {
          const aT = a.createdAt?.toMillis?.() || 0
          const bT = b.createdAt?.toMillis?.() || 0
          return bT - aT
        })[0]
        setLatestSub(latest)

        if (!latest || !latest.paymentStatus) { setStatus('empty'); return }
        if (latest.paymentStatus === 'paid') setStatus('paid')
        else if (latest.paymentStatus === 'unpaid') setStatus('pending')
        else setStatus('failed')
      } catch {
        setStatus('empty')
      }
    }
    const id = setTimeout(check, 2000)
    return () => clearTimeout(id)
  }, [orgId])

  const handleDownloadReceipt = () => {
    if (!org) return
    const printWindow = window.open('', '_blank', 'width=800,height=900')
    if (!printWindow) return

    const formatPrice = (price: number) => `GH₵ ${price.toLocaleString()}`

    const invoiceHtml = `
      <html>
        <head>
          <title>Mondford Transport - Registration Receipt</title>
          <style>
            body {
              font-family: 'Inter', system-ui, -apple-system, sans-serif;
              color: #1e293b;
              margin: 0;
              padding: 40px;
              line-height: 1.5;
            }
            .receipt-header {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-bottom: 2px solid #e2e8f0;
              padding-bottom: 20px;
              margin-bottom: 30px;
            }
            .logo {
              font-size: 24px;
              font-weight: 800;
              color: #008f37;
            }
            .title {
              font-size: 28px;
              font-weight: 700;
              color: #0f172a;
              margin: 0;
            }
            .subtitle {
              color: #64748b;
              font-size: 14px;
              margin-top: 5px;
            }
            .meta-grid {
              display: grid;
              grid-template-columns: repeat(2, 1fr);
              gap: 20px;
              margin-bottom: 40px;
            }
            .meta-card {
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 8px;
              padding: 16px;
            }
            .meta-title {
              font-size: 12px;
              text-transform: uppercase;
              letter-spacing: 0.05em;
              color: #64748b;
              font-weight: 600;
              margin-bottom: 8px;
            }
            .meta-value {
              font-size: 16px;
              font-weight: 700;
              color: #0f172a;
            }
            .meta-code {
              font-size: 20px;
              font-family: monospace;
              color: #16a34a;
              font-weight: 700;
            }
            .details-table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 40px;
            }
            .details-table th {
              background: #f1f5f9;
              text-align: left;
              padding: 12px 16px;
              font-size: 12px;
              text-transform: uppercase;
              color: #475569;
              border-bottom: 1px solid #cbd5e1;
            }
            .details-table td {
              padding: 16px;
              border-bottom: 1px solid #e2e8f0;
              font-size: 14px;
            }
            .total-row {
              font-weight: 700;
              font-size: 16px;
              background: #f8fafc;
            }
            .footer {
              text-align: center;
              margin-top: 60px;
              font-size: 12px;
              color: #64748b;
              border-top: 1px solid #e2e8f0;
              padding-top: 20px;
            }
          </style>
        </head>
        <body>
          <div class="receipt-header">
            <div>
              <h1 class="title">Registration Receipt</h1>
              <div class="subtitle">Mondford Transport Service Portal</div>
            </div>
            <div class="logo">Mondford Transport</div>
          </div>
          
          <div class="meta-grid">
            <div class="meta-card">
              <div class="meta-title">Organization Details</div>
              <div class="meta-value">${org.name}</div>
              <div style="font-size: 14px; color: #475569; margin-top: 4px;">${org.contactEmail} | ${org.contactPhone}</div>
              <div style="font-size: 14px; color: #475569; margin-top: 2px;">${org.address || ''}</div>
            </div>
            <div class="meta-card">
              <div class="meta-title">Organization Code (For Employees)</div>
              <div class="meta-code">${org.uniqueId || 'Generating...'}</div>
              <div style="font-size: 12px; color: #64748b; margin-top: 6px;">Share this code with your employees so they can register in your portal.</div>
            </div>
          </div>

          <table class="details-table">
            <thead>
              <tr>
                <th>Subscription Item</th>
                <th>Details</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>${latestSub?.planName || 'Transport Plan'}</strong>
                  <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Billing Period: ${latestSub?.durationMonths || 1} Month(s)</div>
                </td>
                <td>Subscription Plan (${latestSub?.seats || 0} Seats)</td>
                <td style="text-align: right;">${formatPrice(latestSub?.totalAmount || 0)}</td>
              </tr>
              ${latestSub?.busName ? `
              <tr>
                <td>
                  <strong>Assigned Bus</strong>
                </td>
                <td>${latestSub.busName}</td>
                <td style="text-align: right;">Included</td>
              </tr>
              ` : ''}
              <tr class="total-row">
                <td colspan="2">Total Amount (Paid)</td>
                <td style="text-align: right; color: #008f37;">${formatPrice(latestSub?.totalAmount || 0)}</td>
              </tr>
            </tbody>
          </table>

          <div class="meta-card" style="margin-bottom: 40px; border-left: 4px solid #008f37;">
            <div class="meta-title" style="color: #008f37;">Accessing your portal</div>
            <div style="font-size: 14px; line-height: 1.5;">
              Your admin account is fully active. Go to <strong>${window.location.origin}/org/login</strong> and sign in using your registered email and password. Once inside, you can manage your departments, employees, and view daily transport routes.
            </div>
          </div>

          <div class="footer">
            Thank you for choosing Mondford Transport. For support, contact support@mondfordtransport.com
            <br />
            <small style="margin-top: 8px; display: inline-block;">Receipt Generated on ${new Date().toLocaleDateString()}</small>
          </div>

          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `
    printWindow.document.write(invoiceHtml)
    printWindow.document.close()
  }

  if (status === 'loading') {
    return (
      <div className="page-wrapper">
        <section className="page-hero" style={{
          background: `linear-gradient(135deg, rgba(0,143,55,.55), rgba(0,120,46,.65), rgba(0,107,40,.7)), url(${heroBg})`,
          backgroundSize: 'cover', backgroundPosition: 'center',
        }}>
          <div className="page-hero-overlay" />
          <div className="page-hero-content">
            <h1>Verifying Payment</h1>
            <p>Please wait while we confirm your payment...</p>
          </div>
        </section>
        <section className="subscribe-section">
          <div style={{ maxWidth: 500, margin: '0 auto', textAlign: 'center', padding: '60px 24px' }}>
            <div className="spinner" style={{ width: 48, height: 48, border: '4px solid #e5e7eb', borderTopColor: '#008f37', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 24px' }} />
            <p style={{ color: '#6b7280' }}>Verifying your payment status...</p>
          </div>
        </section>
      </div>
    )
  }

  const isSuccess = status === 'paid'

  return (
    <div className="page-wrapper">
      <section className="page-hero" style={{
        background: `linear-gradient(135deg, rgba(0,143,55,.55), rgba(0,120,46,.65), rgba(0,107,40,.7)), url(${heroBg})`,
        backgroundSize: 'cover', backgroundPosition: 'center',
      }}>
        <div className="page-hero-overlay" />
        <div className="page-hero-content">
          <h1>{isSuccess ? 'Payment Successful' : 'Payment Issue'}</h1>
          <p>{isSuccess ? 'Your subscription is now active' : status === 'pending' ? 'Payment still pending' : 'Something went wrong'}</p>
        </div>
      </section>
      <section className="subscribe-section">
        <div className="subscribe-container" style={{ maxWidth: 500, textAlign: 'center', padding: '40px 24px' }}>
          {isSuccess ? (
            <>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="64" height="64" style={{ color: '#16a34a', marginBottom: 16 }}>
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <path d="m9 11 3 3L22 4" />
              </svg>
              <h2>Subscription Activated!</h2>
              <p style={{ color: '#6b7280', margin: '12px 0 24px' }}>
                Your organization code and login credentials have been configured successfully. You can download your registration details and receipt below.
              </p>

              {org && (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: 20, marginBottom: 24, fontSize: '.9rem', color: '#065f46', textAlign: 'left' }}>
                  <h3 style={{ margin: '0 0 12px 0', fontSize: '1rem', fontWeight: 700, borderBottom: '1px solid #bbf7d0', paddingBottom: '6px', color: '#166534' }}>
                    Registered Organization Details
                  </h3>
                  <div style={{ display: 'grid', gap: '8px', fontSize: '.85rem' }}>
                    <p style={{ margin: 0 }}><strong>Name:</strong> {org.name}</p>
                    <p style={{ margin: 0 }}><strong>Admin Email:</strong> {org.contactEmail}</p>
                    <p style={{ margin: 0 }}><strong>Phone:</strong> {org.contactPhone}</p>
                    <p style={{ margin: 0 }}><strong>Address:</strong> {org.address}</p>
                  </div>
                  
                  <div style={{ background: '#fff', border: '1px solid #bbf7d0', padding: '16px', borderRadius: '8px', marginTop: '12px', textAlign: 'center' }}>
                    <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#166534', fontWeight: 700 }}>
                      Your Unique Organization Code
                    </span>
                    <div style={{ fontSize: '1.5rem', fontFamily: 'monospace', fontWeight: 700, color: '#16a34a', margin: '4px 0', letterSpacing: '2px' }}>
                      {org.uniqueId || 'Generating...'}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: '#166534' }}>
                      Share this code with your employees so they can register and generate their transport boarding passes!
                    </p>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginBottom: '24px' }}>
                {org && (
                  <button 
                    onClick={handleDownloadReceipt}
                    className="modal-submit" 
                    style={{ 
                      display: 'inline-flex', 
                      alignItems: 'center', 
                      gap: '8px', 
                      background: '#0f172a', 
                      color: '#fff', 
                      textDecoration: 'none',
                      padding: '12px 20px',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '.9rem'
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>
                    </svg>
                    Download Receipt (PDF)
                  </button>
                )}
                <Link to="/org/login" className="modal-submit" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', padding: '12px 20px', borderRadius: '8px', fontWeight: 600, fontSize: '.9rem' }}>
                  Go to Login
                </Link>
              </div>
            </>
          ) : status === 'pending' ? (
            <>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="64" height="64" style={{ color: '#d97706', marginBottom: 16 }}>
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
              <h2>Payment Pending</h2>
              <p style={{ color: '#6b7280', margin: '12px 0 24px' }}>
                Your payment has been initiated but is still being processed. Check back later or contact support.
              </p>
              <Link to="/" className="modal-submit" style={{ textDecoration: 'none', display: 'inline-block' }}>
                Back to Home
              </Link>
            </>
          ) : (
            <>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="64" height="64" style={{ color: '#dc2626', marginBottom: 16 }}>
                <circle cx="12" cy="12" r="10" />
                <path d="m15 9-6 6m0-6 6 6" />
              </svg>
              <h2>Payment Not Received</h2>
              <p style={{ color: '#6b7280', margin: '12px 0 24px' }}>
                We could not confirm your payment. If you were charged, please contact support with your transaction ID.
              </p>
              <Link to="/subscribe" className="modal-submit" style={{ textDecoration: 'none', display: 'inline-block' }}>
                Try Again
              </Link>
            </>
          )}
          <p style={{ marginTop: 16 }}>
            <Link to="/" style={{ color: '#008f37', fontSize: '.85rem' }}>Back to Home</Link>
          </p>
        </div>
      </section>
    </div>
  )
}

export default OrgPaymentSuccess
