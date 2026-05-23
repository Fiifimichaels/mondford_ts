import { useState, useCallback, useEffect } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { DriverPortalContext } from '../../pages/driver/DriverPortal'
import { getActiveQRCodeForDriver, createQRCode } from '../../services/firestore'
import QRCodeLib from 'qrcode'

function DriverQRCode() {
  const { driver, org } = useOutletContext<DriverPortalContext>()
  const [qrCodeUrl, setQrCodeUrl] = useState('')
  const [qrCodeId, setQrCodeId] = useState<string | null>(null)
  const [qrStatus, setQrStatus] = useState('')
  const [generatingQr, setGeneratingQr] = useState(false)

  const today = new Date().toISOString().split('T')[0]
  const weekday = new Date(today + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' })
  const formattedDate = new Date(today + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })

  const generateQR = useCallback(async () => {
    if (!driver || !org) return
    setGeneratingQr(true)
    setQrStatus('')
    try {
      const existing = await getActiveQRCodeForDriver(driver.id!, today)
      if (existing) {
        setQrCodeId(existing.id!)
        const jsonStr = JSON.stringify({ qrId: existing.id!, code: existing.code })
        const url = await QRCodeLib.toDataURL(jsonStr, { width: 300, margin: 2 })
        setQrCodeUrl(url)
        setQrStatus('Using existing active QR code for today.')
        setGeneratingQr(false)
        return
      }

      const newCode = Math.random().toString(36).substring(2, 15) + Date.now().toString(36)
      const ref = await createQRCode({
        driverId: driver.id!,
        orgId: org.id!,
        date: today,
        code: newCode,
        isUsed: false,
        scannedBy: null,
      })
      setQrCodeId(ref.id)
      const jsonStr = JSON.stringify({ qrId: ref.id, code: newCode, orgId: org.id!, date: today })
      const url = await QRCodeLib.toDataURL(jsonStr, { width: 300, margin: 2 })
      setQrCodeUrl(url)
      setQrStatus('QR code generated. Show this to employees to scan.')
    } catch (err: any) {
      setQrStatus('Failed to generate QR: ' + (err.message || ''))
    } finally { setGeneratingQr(false) }
  }, [driver, org, today])

  const checkQRStatus = useCallback(async () => {
    if (!qrCodeId || !driver?.id) return
    const qr = await getActiveQRCodeForDriver(driver.id!, today)
    if (!qr || qr.id !== qrCodeId) {
      if (qr && qr.isUsed === false && qr.id !== qrCodeId) {
        setQrCodeId(qr.id!)
        const jsonStr = JSON.stringify({ qrId: qr.id!, code: qr.code, orgId: org?.id, date: today })
        const url = await QRCodeLib.toDataURL(jsonStr, { width: 300, margin: 2 })
        setQrCodeUrl(url)
        setQrStatus('New QR code auto-generated. Show this to employees.')
      }
    }
  }, [qrCodeId, driver, today, org?.id])

  useEffect(() => {
    if (qrCodeUrl) {
      const interval = setInterval(checkQRStatus, 3000)
      return () => clearInterval(interval)
    }
  }, [qrCodeUrl, checkQRStatus])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{
        background: '#fff', borderRadius: 14, padding: 24, textAlign: 'center',
        boxShadow: '0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04)',
      }}>
        <h3 style={{ marginBottom: 16 }}>Attendance QR Code</h3>
        <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: 16 }}>
          Generate a QR code for employees to scan and mark their attendance.
          Each QR code is single-use and a new one auto-generates after each scan.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', marginBottom: 20 }}>
          <div style={{
            padding: '8px 16px', borderRadius: 8,
            background: '#f0fdf4', border: '1px solid #bbf7d0',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2" width="18" height="18">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span style={{ fontSize: '.9rem', fontWeight: 600, color: '#15803d' }}>{formattedDate}</span>
            <span style={{
              padding: '3px 8px', borderRadius: 4, fontSize: '.7rem', fontWeight: 700,
              background: '#008f37', color: '#fff', textTransform: 'uppercase',
            }}>{weekday}</span>
          </div>
          <button className="admin-btn admin-btn-primary" onClick={generateQR} disabled={generatingQr || !driver || !org}
            style={{ padding: '10px 24px' }}>
            {generatingQr ? 'Generating...' : 'Generate QR Code'}
          </button>
        </div>
        {qrCodeUrl && (
          <div style={{
            display: 'inline-block', padding: 20, background: '#fff', borderRadius: 12,
            boxShadow: '0 4px 20px rgba(0,0,0,.1)', marginBottom: 12,
          }}>
            <img src={qrCodeUrl} alt="Attendance QR Code" style={{ width: 260, height: 260 }} />
          </div>
        )}
        {qrStatus && (
          <div style={{
            padding: '10px 14px', borderRadius: 8, fontSize: '.85rem', display: 'inline-block',
            background: qrStatus.includes('Failed') ? '#fee2e2' : qrStatus.includes('existing') ? '#fef3c7' : '#d1fae5',
            color: qrStatus.includes('Failed') ? '#991b1b' : qrStatus.includes('existing') ? '#92400e' : '#065f46',
          }}>{qrStatus}</div>
        )}
        <div style={{ marginTop: 16, padding: '12px 16px', background: '#f0fdf4', borderRadius: 8, fontSize: '.85rem', color: '#065f46', textAlign: 'left' }}>
          <strong>How it works:</strong>
          <ol style={{ margin: '8px 0 0', paddingLeft: 20 }}>
            <li>Click "Generate QR Code" to create a single-use QR for today</li>
            <li>Show the QR to an employee boarding the bus</li>
            <li>Employee scans to mark attendance</li>
            <li>A new QR auto-generates for the next employee</li>
          </ol>
        </div>
      </div>
    </div>
  )
}

export default DriverQRCode