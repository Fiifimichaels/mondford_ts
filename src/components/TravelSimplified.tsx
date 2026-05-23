function TravelSimplified() {
  const highlights = [
    'Easy online booking with instant confirmation',
    'Multiple payment options for your convenience',
    'Real-time trip tracking and updates',
    'Flexible cancellation and rescheduling',
    'Loyalty rewards and special discounts',
  ]

  return (
    <section className="travel-section">
      <div className="travel-container">
        <div className="travel-content">
          <h2>Travel Made Simple</h2>
          <p className="travel-desc">
            No queues, no hassle — just a few taps and you're on your way. Search routes,
            compare prices, pick your seat, and get instant confirmation. Travel planning
            has never been this effortless.
          </p>
          <div className="highlights-list">
            {highlights.map((h, i) => (
              <div key={i} className="highlight-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="check-icon">
                  <path d="M21.801 10A10 10 0 1 1 17 3.335" />
                  <path d="m9 11 3 3L22 4" />
                </svg>
                <span>{h}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="travel-features-card">
          <div className="travel-feature">
            <div className="tf-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M8 6v6" /><path d="M15 6v6" /><path d="M2 12h19.6" />
                <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3" />
                <circle cx="7" cy="18" r="2" /><path d="M9 18h5" /><circle cx="16" cy="18" r="2" />
              </svg>
            </div>
            <div>
              <h3>Modern Fleet</h3>
              <p>State-of-the-art coaches with latest amenities</p>
            </div>
          </div>
          <div className="travel-feature">
            <div className="tf-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </div>
            <div>
              <h3>Wide Network</h3>
              <p>Connecting major cities and towns across Ghana</p>
            </div>
          </div>
          <div className="travel-feature">
            <div className="tf-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div>
              <h3>Punctual Service</h3>
              <p>On-time departures and arrivals guaranteed</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default TravelSimplified
