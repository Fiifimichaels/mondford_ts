import { useState, useEffect, useRef, useCallback } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { getRoutes, getCities, createBooking, saveCustomer, snapshotToArray, type RouteData } from '../services/firestore'
import { getHubtelSettings, createHubtelPayment, sendHubtelSMS, sendBookingEmail } from '../services/hubtel'
import BookingModal from './BookingModal'
import ReceiptModal, { type ReceiptData } from './ReceiptModal'
import heroBg from '../assets/hero.jpg'

const CITIES_CACHE_KEY = 'mondford_cities'

const fallbackCities = [
  'Accra', 'Kumasi', 'Takoradi', 'Tamale', 'Cape Coast',
  'Tema', 'Ho', 'Koforidua', 'Sunyani', 'Bolgatanga',
  'Wa', 'Techiman', 'Nkawkaw', 'Winneba', 'Akosombo'
]

function getCachedCities(): string[] | null {
  try {
    const raw = localStorage.getItem(CITIES_CACHE_KEY)
    if (!raw) return null
    const { data, time } = JSON.parse(raw)
    if (Date.now() - time > 10 * 60 * 1000) return null
    return data
  } catch { return null }
}

function setCachedCities(cities: string[]) {
  try { localStorage.setItem(CITIES_CACHE_KEY, JSON.stringify({ data: cities, time: Date.now() })) } catch { /* ignore */ }
}

const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function HeroSection() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [routes, setRoutes] = useState<(RouteData & { id: string })[]>([])
  const [searched, setSearched] = useState(false)
  const [searching, setSearching] = useState(false)
  const [selectedRoute, setSelectedRoute] = useState<RouteData & { id: string } | null>(null)
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null)
  const cachedCities = getCachedCities()
  const [dbCities, setDbCities] = useState<string[]>(cachedCities ?? [])

  const searchInitiated = useRef(false)

  useEffect(() => {
    getCities().then(snap => {
      const names = snap.docs.map(d => d.data().name as string).filter(Boolean)
      if (names.length) {
        setDbCities(names)
        setCachedCities(names)
      }
    }).catch(() => {})
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const searchQ = params.get('search')
    if (searchQ && !searchInitiated.current) {
      searchInitiated.current = true
      const parts = searchQ.split(/\s*(?:to|→)\s*/i)
      if (parts.length >= 2) {
        setFrom(parts[0].trim())
        setTo(parts[1].trim())
      } else {
        setFrom(searchQ.trim())
      }
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  const searchRoutes = useCallback(async (fromVal: string, toVal: string, dateVal: string) => {
    setSearching(true)
    setSearched(true)
    setSelectedRoute(null)

    try {
      const snapshot = await Promise.race([
        getRoutes(fromVal || undefined, toVal || undefined),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 8000))
      ]) as any

      const direct = snapshotToArray<RouteData>(snapshot)

      const reverseSnap = await Promise.race([
        getRoutes(toVal || undefined, fromVal || undefined),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 8000))
      ]) as any

      const reverse = snapshotToArray<RouteData>(reverseSnap)
        .filter(r => r.returnDepartureTime)
        .map(r => ({
          ...r,
          id: r.id + '-return',
          from: r.to,
          to: r.from,
          departureTime: r.returnDepartureTime!,
          arrivalTime: r.returnArrivalTime || r.arrivalTime,
          operatingDays: r.returnOperatingDays || r.operatingDays,
          isReturn: true as true,
          originalRouteId: r.id,
        }))

      const d = new Date(dateVal + 'T00:00:00')
      const selectedDay = dayNames[d.getDay()]
      const all = [...direct, ...reverse].filter(r => r.operatingDays.includes(selectedDay))
      setRoutes(all.length ? all : [])
    } catch (err) {
      console.error('Search error:', err)
      setRoutes([])
    } finally {
      setSearching(false)
    }
  }, [])

  useEffect(() => {
    if (dbCities.length && searchInitiated.current && from) {
      const timer = setTimeout(() => searchRoutes(from, to, date), 100)
      return () => clearTimeout(timer)
    }
  }, [dbCities, from, to, date, searchRoutes])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('hubtel_callback') === '1') {
      const recovery = async () => {
        // Check for new sessionStorage format (pending booking data saved before payment)
        const pendingDataStr = sessionStorage.getItem('pendingBookingData')
        const tempBookingId = sessionStorage.getItem('tempBookingId')
        
        if (pendingDataStr && tempBookingId) {
          try {
            const pendingData = JSON.parse(pendingDataStr)
            
            // Create the booking in Firestore with payment confirmed
            const bookingRef = await createBooking({
              from: pendingData.from,
              to: pendingData.to,
              date: pendingData.date,
              passengerName: pendingData.passengerName,
              email: pendingData.email,
              phone: pendingData.phone,
              routeId: pendingData.routeId,
              departureTime: pendingData.departureTime,
              arrivalTime: pendingData.arrivalTime,
              price: pendingData.price,
              seatNumber: pendingData.seatNumber,
              paymentStatus: 'paid',
              status: 'confirmed',
            })
            
            // Save customer info
            saveCustomer({ name: pendingData.passengerName, phone: pendingData.phone, email: pendingData.email }).catch(e => console.error('saveCustomer failed', e))
            
            try {
              const smsMsg = `Dear ${pendingData.passengerName}, your booking from ${pendingData.from} to ${pendingData.to} on ${pendingData.date} at ${pendingData.departureTime} is confirmed. Seat: ${pendingData.seatNumber}. Thank you for choosing Mondford Transport.`
              await sendHubtelSMS({ to: pendingData.phone, message: smsMsg })
            } catch (e) { console.error('SMS send failed', e) }
            
            try {
              const dateStr = new Date(pendingData.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
              const emailHtml = `
                <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;background:#f9fafb">
                  <div style="text-align:center;padding:32px;background:#008f37;border-radius:12px 12px 0 0">
                    <h1 style="color:white;margin:0;font-size:24px">Booking Confirmed</h1>
                  </div>
                  <div style="padding:32px;background:white;border-radius:0 0 12px 12px;box-shadow:0 2px 8px rgba(0,0,0,.06)">
                    <p style="font-size:16px;color:#374151">Dear <strong>${pendingData.passengerName}</strong>,</p>
                    <p style="font-size:14px;color:#6b7280">Your bus ticket has been booked successfully.</p>
                    <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px">
                      <tr><td style="padding:8px 12px;border:1px solid #e5e7eb;color:#6b7280">Route</td><td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600">${pendingData.from} → ${pendingData.to}</td></tr>
                      <tr><td style="padding:8px 12px;border:1px solid #e5e7eb;color:#6b7280">Date</td><td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600">${dateStr}</td></tr>
                      <tr><td style="padding:8px 12px;border:1px solid #e5e7eb;color:#6b7280">Departure</td><td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600">${pendingData.departureTime || '—'}</td></tr>
                      <tr><td style="padding:8px 12px;border:1px solid #e5e7eb;color:#6b7280">Seat</td><td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600">${pendingData.seatNumber}</td></tr>
                      <tr><td style="padding:8px 12px;border:1px solid #e5e7eb;color:#6b7280">Amount Paid</td><td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600;color:#008f37">GH₵ ${pendingData.price}</td></tr>
                    </table>
                    <p style="font-size:14px;color:#6b7280">Thank you for choosing <strong>Mondford Transport</strong>. Safe travels!</p>
                  </div>
                </div>
              `
              await sendBookingEmail({ to: pendingData.email, subject: 'Booking Confirmed — Mondford Transport', html: emailHtml })
            } catch (e) { console.error('Email send failed', e) }
            
            // Show receipt
            setReceiptData({
              passengerName: pendingData.passengerName,
              email: pendingData.email,
              phone: pendingData.phone,
              from: pendingData.from,
              to: pendingData.to,
              date: pendingData.date,
              departureTime: pendingData.departureTime,
              arrivalTime: pendingData.arrivalTime,
              price: pendingData.price,
              seatNumber: pendingData.seatNumber,
              bookingId: bookingRef.id.toUpperCase().substring(0, 8),
            })
          } catch (err) {
            console.error('Failed to complete booking after payment:', err)
          }
          // Clean up sessionStorage
          sessionStorage.removeItem('pendingBookingData')
          sessionStorage.removeItem('tempBookingId')
        }
        
        // Legacy support: Check for old format (booking already saved to Firestore)
        const pendingBookingId = sessionStorage.getItem('pendingBookingId')
        if (pendingBookingId) {
          try {
            const snap = await getDoc(doc(db, 'bookings', pendingBookingId))
            if (snap.exists()) {
              const d = snap.data()
              if (d.paymentStatus === 'unpaid' || d.status === 'pending') {
                const { doc: fDoc, updateDoc } = await import('firebase/firestore')
                await updateDoc(fDoc(db, 'bookings', pendingBookingId), { paymentStatus: 'paid', status: 'confirmed' })
                try {
                  await sendHubtelSMS({ to: d.phone, message: `Dear ${d.passengerName}, your booking from ${d.from} to ${d.to} on ${d.date} at ${d.departureTime || ''} is confirmed. Seat: ${d.seatNumber || ''}. Thank you for choosing Mondford Transport.` })
                } catch (e) { console.error('Legacy booking SMS failed', e) }
                try {
                  const dateStr = new Date(d.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
                  await sendBookingEmail({ to: d.email, subject: 'Booking Confirmed — Mondford Transport', html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:32px;background:#f9fafb"><div style="text-align:center;padding:32px;background:#008f37;border-radius:12px 12px 0 0"><h1 style="color:white;margin:0;font-size:24px">Booking Confirmed</h1></div><div style="padding:32px;background:white;border-radius:0 0 12px 12px;box-shadow:0 2px 8px rgba(0,0,0,.06)"><p style="font-size:16px;color:#374151">Dear <strong>${d.passengerName}</strong>,</p><p style="font-size:14px;color:#6b7280">Your bus ticket has been booked successfully.</p><table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px"><tr><td style="padding:8px 12px;border:1px solid #e5e7eb;color:#6b7280">Route</td><td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600">${d.from} → ${d.to}</td></tr><tr><td style="padding:8px 12px;border:1px solid #e5e7eb;color:#6b7280">Date</td><td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600">${dateStr}</td></tr><tr><td style="padding:8px 12px;border:1px solid #e5e7eb;color:#6b7280">Departure</td><td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600">${d.departureTime || '—'}</td></tr><tr><td style="padding:8px 12px;border:1px solid #e5e7eb;color:#6b7280">Seat</td><td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600">${d.seatNumber || 'Auto-assigned'}</td></tr><tr><td style="padding:8px 12px;border:1px solid #e5e7eb;color:#6b7280">Amount Paid</td><td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600;color:#008f37">GH₵ ${d.price || '—'}</td></tr></table><p style="font-size:14px;color:#6b7280">Thank you for choosing <strong>Mondford Transport</strong>. Safe travels!</p></div></div>` })
                } catch (e) { console.error('Legacy booking email failed', e) }
              }
              setReceiptData({
                passengerName: d.passengerName,
                email: d.email,
                phone: d.phone,
                from: d.from,
                to: d.to,
                date: d.date,
                departureTime: d.departureTime,
                arrivalTime: d.arrivalTime,
                price: d.price,
                seatNumber: d.seatNumber,
                bookingId: pendingBookingId.toUpperCase().substring(0, 8),
              })
            }
          } catch (e) { console.error('Booking lookup failed', e) }
          sessionStorage.removeItem('pendingBookingId')
        }
      }
      recovery()
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  const swapLocations = () => {
    setFrom(to)
    setTo(from)
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    searchRoutes(from, to, date)
  }

  const handlePay = async (passenger: { passengerName: string; email: string; phone: string }) => {
    const hasPayment = await getHubtelSettings()

    if (hasPayment) {
      const returnUrl = window.location.origin + '?hubtel_callback=1'
      const actualFrom = selectedRoute?.from || from
      const actualTo = selectedRoute?.to || to
      const generatedSeat = `${String.fromCharCode(65 + Math.floor(Math.random() * 4))}${Math.floor(Math.random() * 20) + 1}`

      // Store booking data in sessionStorage temporarily (not saved to Firestore yet)
      const pendingBookingData = {
        from: actualFrom,
        to: actualTo,
        date,
        ...passenger,
        routeId: selectedRoute?.id,
        departureTime: selectedRoute?.departureTime,
        arrivalTime: selectedRoute?.arrivalTime,
        price: selectedRoute?.price,
        seatNumber: generatedSeat,
      }
      const tempBookingId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      sessionStorage.setItem('pendingBookingData', JSON.stringify(pendingBookingData))
      sessionStorage.setItem('tempBookingId', tempBookingId)

      try {
        const config = await createHubtelPayment({
          totalAmount: selectedRoute?.price || 0,
          description: `Bus ticket: ${actualFrom} → ${actualTo}, ${date}`,
          returnUrl,
          bookingId: tempBookingId,
          customerPhoneNumber: passenger.phone,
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
              customerPhoneNumber: config.customerPhoneNumber || passenger.phone,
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
      } catch (err) {
        console.error('Hubtel payment failed:', err)
        sessionStorage.removeItem('pendingBookingData')
        sessionStorage.removeItem('tempBookingId')
        throw new Error('Payment service unavailable. Please try again later.')
      }
    } else {
      // No payment configured - show error instead of auto-confirming
      throw new Error('Payment service not configured. Please try again later or contact support.')
    }
  }

  const citySource = dbCities.length ? dbCities : fallbackCities
  const cities = routes.length
    ? [...new Set([...routes.map(r => r.from), ...routes.map(r => r.to), ...citySource])]
    : citySource

  return (
    <>
      <section className="hero-banner" style={{
        backgroundImage: `linear-gradient(135deg, rgba(0,143,55,.55), rgba(0,120,46,.65), rgba(0,107,40,.7)), url(${heroBg})`,
      }}>
        <div className="hero-overlay" />
          <div className="hero-content">
            <h1 className="hero-title">Travel Ghana with Comfort & Confidence</h1>
            <p className="hero-subtitle">
              Book intercity bus tickets, send parcels, or hire a coach — all online. Serving Accra, Kumasi, Takoradi, Tamale, and 15+ cities with free WiFi, AC, and 24/7 support.
            </p>
            <div className="booking-header">
              <h2>Book Your Trip</h2>
              <p>Find and book comfortable bus trips to destinations across Ghana</p>
            </div>
          </div>
        </section>

        <section className="booking-section">
          <div className="booking-card">
            <form className="booking-form" onSubmit={handleSearch}>
            <div className="form-group">
              <label>From</label>
              <select value={from} onChange={e => setFrom(e.target.value)}>
                <option value="">Departure city</option>
                {cities.filter(c => c !== to).map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <button type="button" className="swap-btn" onClick={swapLocations} title="Swap destinations">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M8 3 4 7l4 4" /><path d="M4 7h16" /><path d="m16 21 4-4-4-4" /><path d="M20 17H4" />
              </svg>
            </button>

            <div className="form-group">
              <label>To</label>
              <select value={to} onChange={e => setTo(e.target.value)}>
                <option value="">Destination city</option>
                {cities.filter(c => c !== from).map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Departure Date</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>

            <button type="submit" className="search-btn" disabled={searching}>
              {searching ? 'Searching...' : 'Search trips'}
            </button>
          </form>

          {searched && (
            <div className="search-results">
              {routes.length > 0 ? (
                <>
                  <h3>Available Trips</h3>
                  <div className="routes-list">
                      {routes.map(route => (
                        <div
                          key={route.id}
                          className={`route-card ${selectedRoute?.id === route.id ? 'selected' : ''}`}
                          onClick={() => setSelectedRoute(route)}
                        >
                          <div className="route-times">
                            <span className="time">{route.departureTime}</span>
                            <span className="route-line">
                              <span className="dot" />
                              <span className="line" />
                              <span className="dot" />
                            </span>
                            <span className="time">{route.arrivalTime}</span>
                          </div>
                          <div className="route-cities">
                            <span>{route.from}</span>
                            <span>→</span>
                            <span>{route.to}</span>
                          </div>
                          <div className="route-info">
                            <span className="bus-type">{route.busType}</span>
                            <span className="seats">{route.availableSeats} seats left</span>
                          </div>
                          <div className="route-day-times">
                            <span className="day-label">Operates: {route.operatingDays.join(' · ')}</span>
                            <span className="depart-label">Departs {route.departureTime}</span>
                          </div>
                          <div className="route-price">
                            <span className="price">GH₵ {route.price}</span>
                            {selectedRoute?.id === route.id && <span className="selected-badge">Selected</span>}
                          </div>
                        </div>
                      ))}
                  </div>
                  {selectedRoute && (
                    <button
                      className="book-now-btn"
                      onClick={() => document.getElementById('booking-modal-trigger')?.click()}
                    >
                      Book Now — GH₵ {selectedRoute.price}
                    </button>
                  )}
                  <div id="booking-modal-trigger" style={{ display: 'none' }} />
                </>
              ) : (
                <div className="no-results">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
                  </svg>
                  <p>No trips found for this route. Try different cities or dates.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {selectedRoute && (
        <BookingModal
          from={from}
          to={to}
          date={date}
          price={selectedRoute.price}
          onClose={() => setSelectedRoute(null)}
          onPay={handlePay}
        />
      )}

      {receiptData && (
        <ReceiptModal
          receipt={receiptData}
          onClose={() => setReceiptData(null)}
        />
      )}
    </>
  )
}

export default HeroSection