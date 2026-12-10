import { contactLinks } from '../data/landing'
import { WhatsAppIcon } from './WhatsAppIcon'

export function WhatsAppFloatingLink() {
  return (
    <a
      className="whatsapp-floating-link"
      href={contactLinks.whatsappHref}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Message ${contactLinks.whatsappNumber} on WhatsApp (opens in a new tab)`}
    >
      <span className="whatsapp-floating-label">Let's chat</span>
      <span className="whatsapp-floating-icon"><WhatsAppIcon /></span>
    </a>
  )
}
