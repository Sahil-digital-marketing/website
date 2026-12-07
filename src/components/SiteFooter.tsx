import { contactLinks, navigationLinks, services } from '../data/landing'
import { homeSectionHref } from '../lib/navigation'

function ContactIcon({ kind }: { kind: 'email' | 'whatsapp' | 'instagram' }) {
  if (kind === 'email') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" /></svg>
  if (kind === 'instagram') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.4" cy="6.7" r=".8" fill="currentColor" stroke="none" /></svg>
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.4 11.8a8.4 8.4 0 0 1-12.6 7.3L3 20.5l1.5-4.6a8.4 8.4 0 1 1 15.9-4.1Z" /><path d="M8.4 8.3c-.4.3-.7.9-.7 1.5 0 2 3 5 5 5 .7 0 1.3-.3 1.6-.7l-1.5-1.1-.9.7a7.6 7.6 0 0 1-2.7-2.7l.7-.9-1.5-1.3Z" /></svg>
}

export function SiteFooter() {
  return (
    <footer className="site-footer photo-field">
      <div className="footer-brand-row">
        <a className="footer-brand" href="/" aria-label="SAHIL Digital Marketing home"><img src="/brand/sahil-logo-sm.webp" width="481" height="268" alt="" /></a>
        <p className="footer-name" aria-hidden="true">SAHIL</p>
      </div>
      <div className="footer-inner">
        <div className="footer-places">
          <h2 className="visually-hidden">Contact SAHIL Digital Marketing</h2>
          <a href={`mailto:${contactLinks.email}`} aria-label={`Email ${contactLinks.email}`}><ContactIcon kind="email" /><span>Email</span></a>
          <a href={contactLinks.whatsappHref} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${contactLinks.whatsappNumber}`}><ContactIcon kind="whatsapp" /><span>WhatsApp</span></a>
          <a href={contactLinks.instagramHref} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><ContactIcon kind="instagram" /><span>Instagram</span></a>
        </div>
        <nav className="footer-column" aria-label="Footer navigation">
          <h3>Explore</h3>
          {navigationLinks.map((link) => <a href={link.href.startsWith('#') ? homeSectionHref(link.href) : link.href} key={link.href}>{link.label}</a>)}
        </nav>
        <div className="footer-column">
          <h3>Services</h3>
          {services.map((service) => <a href={service.href} key={service.id}>{service.title}</a>)}
        </div>
        <div className="footer-column">
          <h3>Studio</h3>
          <p>SAHIL Digital Marketing</p>
          <p>The signature of success.</p>
          <p>Serving businesses across India.</p>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} SAHIL Digital Marketing. All rights reserved.</span>
        <a href="#top">Back to top</a>
        <a href="/privacy">Privacy notice</a>
      </div>
    </footer>
  )
}
