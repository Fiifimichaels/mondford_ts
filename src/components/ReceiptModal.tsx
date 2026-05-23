export interface ReceiptData {
  passengerName: string
  email: string
  phone: string
  from: string
  to: string
  date: string
  departureTime?: string
  arrivalTime?: string
  price?: number
  seatNumber?: string
  bookingId?: string
}

interface ReceiptModalProps {
  receipt: ReceiptData
  onClose: () => void
}

function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="modal-overlay receipt-modal-overlay" onClick={onClose}>
      <div className="modal-content receipt-modal-content" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} title="Close">&times;</button>
        
        <div className="receipt-card" id="receipt-print-area">
          <div className="receipt-header">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="receipt-success-icon">
              <path d="M21.801 10A10 10 0 1 1 17 3.335" />
              <path d="m9 11 3 3L22 4" />
            </svg>
            <h2>Payment Successful!</h2>
            <p>Your booking has been confirmed</p>
          </div>
          
          <div className="receipt-body">
            <div className="receipt-ticket">
              <div className="ticket-top">
                <div className="ticket-route">
                  <div className="ticket-city">
                    <span className="city-label">FROM</span>
                    <h3>{receipt.from}</h3>
                    <span className="city-time">{receipt.departureTime || '--:--'}</span>
                  </div>
                  <div className="ticket-divider">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="bus-icon">
                      <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
                      <circle cx="7" cy="17" r="2" />
                      <path d="M9 17h6" />
                      <circle cx="17" cy="17" r="2" />
                    </svg>
                  </div>
                  <div className="ticket-city text-right">
                    <span className="city-label">TO</span>
                    <h3>{receipt.to}</h3>
                    <span className="city-time">{receipt.arrivalTime || '--:--'}</span>
                  </div>
                </div>
              </div>
              
              <div className="ticket-notch-left"></div>
              <div className="ticket-notch-right"></div>
              
              <div className="ticket-bottom">
                <div className="ticket-details-grid">
                  <div className="detail-item">
                    <span className="detail-label">Passenger</span>
                    <span className="detail-value">{receipt.passengerName}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Contact</span>
                    <span className="detail-value" style={{ fontSize: '.85rem' }}>{receipt.phone}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Date</span>
                    <span className="detail-value">{new Date(receipt.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Seat No.</span>
                    <span className="detail-value seat-badge">{receipt.seatNumber || 'TBD'}</span>
                  </div>
                  <div className="detail-item" style={{ gridColumn: '1 / -1', borderTop: '1px solid #e2e8f0', paddingTop: 12, marginTop: 4 }}>
                    <span className="detail-label">Price Paid</span>
                    <span className="detail-value price-value" style={{ fontSize: '1.3rem' }}>GH₵ {receipt.price || 0}</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="receipt-footer-info">
              <p><strong>Booking Ref:</strong> {receipt.bookingId || Math.random().toString(36).substring(2, 10).toUpperCase()}</p>
              <p>A copy of this receipt has been sent to <strong>{receipt.email}</strong></p>
              <div style={{ marginTop: 12, padding: '10px 16px', background: '#f8fafc', borderRadius: 8, fontSize: '.75rem', color: '#94a3b8' }}>
                Mondford Transport &middot; Receipt #{receipt.bookingId?.slice(-8).toUpperCase() || 'N/A'}
              </div>
            </div>
          </div>
        </div>

        <div className="receipt-actions">
          <button className="btn-print" onClick={handlePrint}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
            Print Receipt
          </button>
          <button className="btn-done" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  )
}

export default ReceiptModal
