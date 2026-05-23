import { useState, useEffect } from 'react'
import heroBg from '../assets/hero.jpg'
import SEO from '../components/SEO'
import { createCorporateHire, getHireServices, snapshotToArray, type HireServiceData, getAllSubscriptions } from '../services/firestore'

function ServicesPage() {
  const [hirePackages, setHirePackages] = useState<HireServiceData[]>([])
  const [showHireModal, setShowHireModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [selectedPackage, setSelectedPackage] = useState<HireServiceData | null>(null)
  const [formData, setFormData] = useState({
    companyName: '',
    contactPerson: '',
    email: '',
    phone: '',
    dateNeeded: '',
    busesNeeded: 1,
    requirements: ''
  })

  useEffect(() => {
    Promise.all([
      getHireServices(),
      getAllSubscriptions()
    ]).then(([busesSnap, subs]) => {
      const takenBusIds = new Set(
        subs.filter(s => s.status === 'active' || s.status === 'pending').map(s => s.busId).filter(Boolean)
      )
      const allBuses = snapshotToArray<HireServiceData>(busesSnap)
      setHirePackages(allBuses.filter(x => x.isActive && !takenBusIds.has(x.id)))
    }).catch(() => {})
  }, [])

  const handleHireSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await createCorporateHire({
        ...formData,
        busesNeeded: Number(formData.busesNeeded)
      })
      setSuccess(true)
      setFormData({
        companyName: '',
        contactPerson: '',
        email: '',
        phone: '',
        dateNeeded: '',
        busesNeeded: 1,
        requirements: ''
      })
      setTimeout(() => {
        setSuccess(false)
        setShowHireModal(false)
        setSelectedPackage(null)
      }, 3000)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const openHireModal = (pkg: HireServiceData | null) => {
    setSelectedPackage(pkg)
    setShowHireModal(true)
  }

  const services = [
    {
      title: 'Passenger Transport',
      desc: 'Comfortable and reliable intercity bus services connecting all major cities and towns across Ghana.',
      features: ['Air-conditioned coaches', 'Complimentary WiFi', 'Onboard entertainment', 'Refreshments'],
    },
    {
      title: 'Parcel Delivery',
      desc: 'Fast and secure parcel delivery between all our terminal locations nationwide.',
      features: ['Same-day delivery', 'Real-time tracking', 'Insurance available', 'Door-to-door options'],
    },
    {
      title: 'Tour & Travel',
      desc: 'Curated tour packages and travel experiences to Ghana\'s most beautiful destinations.',
      features: ['Guided tours', 'Group discounts', 'Hotel partnerships', 'Custom itineraries'],
    },
  ]

  return (
    <>
      <SEO title="Bus, Parcel &amp; Coach Hire Services in Ghana" description="Passenger transport, same-day parcel delivery, guided tour packages, and bus hire services across Ghana. Corporate, school, wedding, and group coach rental available." path="/services" />
      <div className="page-wrapper">
      <section className="page-hero" style={{
        background: `linear-gradient(135deg, rgba(0,143,55,.55), rgba(0,120,46,.65), rgba(0,107,40,.7)), url(${heroBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}>
        <div className="page-hero-overlay" />
        <div className="page-hero-content">
          <h1>Our Services</h1>
          <p>Comprehensive transport solutions for every journey</p>
        </div>
      </section>

      <section className="services-section">
        <div className="services-container">
          {services.map((s, i) => (
            <div key={i} className="service-card">
              <div className="service-number">0{i + 1}</div>
              <h2>{s.title}</h2>
              <p className="service-desc">{s.desc}</p>
              <ul className="service-features">
                {s.features.map((f, j) => (
                  <li key={j}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21.801 10A10 10 0 1 1 17 3.335" />
                      <path d="m9 11 3 3L22 4" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="hire-section">
        <div className="hire-section-container">
          <div className="hire-section-header">
            <h2>Bus Hire Services</h2>
            <p>Rent our modern buses for corporate events, school trips, weddings, funerals, and group travel.</p>
          </div>

          {hirePackages.length === 0 ? (
            <div className="hire-empty">
              <p>Our bus hire packages are being updated. Please contact us directly for inquiries.</p>
              <a href="/contact" className="cta-btn" style={{ display: 'inline-flex', marginTop: '1rem' }}>
                Contact Us
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
                </svg>
              </a>
            </div>
          ) : (
            <div className="hire-cards">
              {hirePackages.map(pkg => (
                <div key={pkg.id} className="hire-card">
                  {pkg.imageUrl && (
                    <div className="hire-card-img">
                      <img src={pkg.imageUrl} alt={pkg.title} loading="lazy" />
                    </div>
                  )}
                  <div className="hire-card-body">
                    <h3>{pkg.title}</h3>
                    <p className="hire-card-desc">{pkg.description}</p>
                    <div className="hire-card-meta">
                      <span className="hire-card-capacity">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                          <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                          <circle cx="9" cy="7" r="4" />
                          <path d="M23 21v-2a4 4 0 00-3-3.87" />
                          <path d="M16 3.13a4 4 0 010 7.75" />
                        </svg>
                        Up to {pkg.capacity} seats
                      </span>
                      <span className="hire-card-price">GH₵ {pkg.price} <small>/{pkg.priceLabel}</small></span>
                    </div>
                    {pkg.features && pkg.features.length > 0 && (
                      <ul className="hire-card-features">
                        {pkg.features.map(f => (
                          <li key={f}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                            {f}
                          </li>
                        ))}
                      </ul>
                    )}
                    <button className="cta-btn" style={{ width: '100%', marginTop: 'auto' }} onClick={() => openHireModal(pkg)}>
                      Request This Bus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="cta-section">
        <div className="cta-container">
          <h2>Need a Custom Solution?</h2>
          <p>Contact us for personalized transport arrangements for your group or event</p>
          <a href="/contact" className="cta-btn">
            Get in Touch
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
            </svg>
          </a>
        </div>
      </section>

      {showHireModal && (
        <div className="modal-overlay" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
        }}>
          <div className="modal-content" style={{
            background: 'white', padding: '2rem', borderRadius: '12px', width: '90%', maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', color: '#1a1a1a', margin: 0 }}>
                {selectedPackage ? `Request: ${selectedPackage.title}` : 'Corporate Bus Hire Request'}
              </h2>
              <button onClick={() => { setShowHireModal(false); setSelectedPackage(null) }} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
            </div>
            
            {success ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#008f37' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: '48px', height: '48px', margin: '0 auto 1rem' }}>
                  <path d="M20 6L9 17l-5-5" />
                </svg>
                <h3>Request Submitted!</h3>
                <p>Our team will contact you shortly.</p>
              </div>
            ) : (
              <form onSubmit={handleHireSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {error && <div style={{ color: 'red', fontSize: '0.875rem' }}>{error}</div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.875rem', fontWeight: 500, color: '#4b5563' }}>Company Name *</label>
                    <input type="text" required value={formData.companyName} onChange={e => setFormData({...formData, companyName: e.target.value})} style={{ padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '6px' }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.875rem', fontWeight: 500, color: '#4b5563' }}>Contact Person *</label>
                    <input type="text" required value={formData.contactPerson} onChange={e => setFormData({...formData, contactPerson: e.target.value})} style={{ padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '6px' }} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.875rem', fontWeight: 500, color: '#4b5563' }}>Email *</label>
                    <input type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} style={{ padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '6px' }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.875rem', fontWeight: 500, color: '#4b5563' }}>Phone Number *</label>
                    <input type="tel" required value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} style={{ padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '6px' }} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.875rem', fontWeight: 500, color: '#4b5563' }}>Date Needed *</label>
                    <input type="date" required value={formData.dateNeeded} onChange={e => setFormData({...formData, dateNeeded: e.target.value})} style={{ padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '6px' }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label style={{ fontSize: '0.875rem', fontWeight: 500, color: '#4b5563' }}>Number of Buses *</label>
                    <input type="number" min="1" required value={formData.busesNeeded} onChange={e => setFormData({...formData, busesNeeded: Number(e.target.value)})} style={{ padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '6px' }} />
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.875rem', fontWeight: 500, color: '#4b5563' }}>Requirements / Itinerary *</label>
                  <textarea rows={4} required value={formData.requirements} onChange={e => setFormData({...formData, requirements: e.target.value})} style={{ padding: '0.75rem', border: '1px solid #d1d5db', borderRadius: '6px' }} placeholder="E.g., Pickup location, destinations, return date..." />
                </div>
                <button type="submit" disabled={loading} style={{ marginTop: '1rem', padding: '1rem', backgroundColor: '#008f37', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer' }}>
                  {loading ? 'Submitting...' : 'Submit Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
    </>
  )
}

export default ServicesPage
