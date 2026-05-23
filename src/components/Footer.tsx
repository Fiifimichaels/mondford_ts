import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getSocialLinks, type SocialLink } from '../services/firestore'


const PLATFORM_SVG: Record<string, string> = {
  facebook: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z',
  instagram: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z',
  twitter: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  tiktok: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
}

const DEFAULT_SVG = 'M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71'

const FALLBACK_LINKS: SocialLink[] = [
  { platform: 'Facebook', url: '#', icon: 'facebook', active: true, order: 0 },
  { platform: 'Instagram', url: '#', icon: 'instagram', active: true, order: 1 },
  { platform: 'Twitter', url: '#', icon: 'twitter', active: true, order: 2 },
  { platform: 'TikTok', url: '#', icon: 'tiktok', active: true, order: 3 },
]

function Footer() {
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>(FALLBACK_LINKS)

  useEffect(() => {
    getSocialLinks().then(setSocialLinks).catch(err => {
      console.error('Failed to load social links:', err)
    })
  }, [])

  const activeLinks = socialLinks.filter(l => l.active && l.url)

  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-main">
          <div className="footer-brand">
            <Link to="/" className="footer-logo" aria-label="Mondford Transport">
              <svg viewBox="0 0 40 40" className="footer-logo-badge">
                <rect width="40" height="40" rx="8" fill="#008f37" />
                <path d="M10 30V10h4l6 10 6-10h4v20h-5V18l-5 10-5-10v12z" fill="#fff" />
              </svg>
            </Link>
            <p className="footer-desc">
              Ghana's trusted transport service connecting cities and communities with comfort, safety, and reliability since 2010.
            </p>
            <div className="footer-contact-items">
              <div className="footer-contact-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
                <span>+233 24 000 0000</span>
              </div>
              <div className="footer-contact-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><path d="M22 6l-10 7L2 6" /></svg>
                <span>info@mondfordtransport.com</span>
              </div>
              <div className="footer-contact-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
                <span>Accra, Ghana</span>
              </div>
            </div>
          </div>

          <div className="footer-links">
            <div className="footer-link-group">
              <span className="footer-link-title">Quick Links</span>
              <Link to="/">Home</Link>
              <Link to="/services">Our Services</Link>
              <Link to="/terminals">Terminals</Link>
              <Link to="/contact">Contact Us</Link>
              <Link to="/terms">Terms & Conditions</Link>
            </div>
            <div className="footer-link-group">
              <span className="footer-link-title">Services</span>
              <Link to="/services">Passenger Transport</Link>
              <Link to="/services">Parcel Delivery</Link>
              <Link to="/services">Tour & Travel</Link>
              <Link to="/services">Bus Hire</Link>
            </div>
            <div className="footer-link-group">
              <span className="footer-link-title">Portals</span>
              <Link to="/subscribe">For Organizations</Link>
              <Link to="/org/login">Organization Login</Link>
              <Link to="/driver">Driver Portal</Link>
              <Link to="/admin">System Admin</Link>
            </div>
          </div>
        </div>

        <div className="footer-newsletter">
          <div className="footer-newsletter-text">
            <h4>Stay Updated</h4>
            <p>Get the latest routes, promotions, and travel tips delivered to your inbox.</p>
          </div>
          <form className="footer-newsletter-form" onSubmit={e => e.preventDefault()}>
            <input type="email" placeholder="Enter your email" required />
            <button type="submit">Subscribe</button>
          </form>
        </div>

        <div className="footer-bottom">
          <p>Copyright &copy; {new Date().getFullYear()} Mondford Transport. All rights reserved.</p>
          <div className="social-links">
            {activeLinks.map((link, i) => (
              <a key={i} href={link.url} target="_blank" rel="noopener noreferrer" aria-label={link.platform}>
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d={PLATFORM_SVG[link.icon] || DEFAULT_SVG} />
                </svg>
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer