function CTASection() {
  return (
    <section className="cta-section">
      <div className="cta-container">
        <h2>Ready to Start Your Journey?</h2>
        <p>Join thousands of happy travelers who choose Mondford every day. Comfortable rides, friendly service, and destinations across Ghana — your next adventure starts here.</p>
        <button className="cta-btn" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          Book Your Trip Now
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
          </svg>
        </button>
      </div>
    </section>
  )
}

export default CTASection
