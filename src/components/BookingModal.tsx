import { useState } from 'react'

interface BookingModalProps {
  from: string
  to: string
  date: string
  price?: number
  onClose: () => void
  onPay: (data: { passengerName: string; email: string; phone: string }) => Promise<void>
  message?: string
}

function BookingModal({ from, to, date, price, onClose, onPay, message }: BookingModalProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [processing, setProcessing] = useState(false)

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Name is required'
    if (!email.trim()) errs.email = 'Email is required'
    else if (!/\S+@\S+\.\S+/.test(email)) errs.email = 'Invalid email'
    if (!phone.trim()) errs.phone = 'Phone is required'
    else if (!/^\+?[\d\s-]{8,15}$/.test(phone)) errs.phone = 'Invalid phone number'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setProcessing(true)
    try {
      await onPay({ passengerName: name, email, phone })
    } catch (err: any) {
      setErrors({ form: err.message || 'Payment failed. Please try again.' })
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>&times;</button>

        <div className="modal-header">
          <h2>Complete Your Booking</h2>
          <p className="modal-route">
            <span className="tag-green">{from}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="arrow-icon">
              <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
            </svg>
            <span className="tag-orange">{to}</span>
            <span className="date-badge">{new Date(date).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </p>
          {price !== undefined && (
            <p className="modal-price" style={{ marginTop: '0.5rem', fontWeight: 600, color: '#008f37' }}>
              Amount Due: GH₵ {price}
            </p>
          )}
        </div>

        {errors.form && <div className="modal-message" style={{ background: '#fee2e2', color: '#991b1b' }}>{errors.form}</div>}
        {message && <div className="modal-message">{message}</div>}

        <form onSubmit={handleSubmit}>
          <div className="modal-form-group">
            <label>Full Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="John Doe"
              disabled={processing}
            />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </div>
          <div className="modal-form-group">
            <label>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="john@example.com"
              disabled={processing}
            />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </div>
          <div className="modal-form-group">
            <label>Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="+233 55 123 4567"
              disabled={processing}
            />
            {errors.phone && <span className="field-error">{errors.phone}</span>}
          </div>
          <button type="submit" className="modal-submit" disabled={processing}>
            {processing ? 'Processing Payment...' : 'Pay & Book'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default BookingModal