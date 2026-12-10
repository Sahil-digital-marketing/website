import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '../src/styles.css'
import '../src/reference-theme.css'
import { EnquiryProvider } from '../src/components/EnquiryContext'
import { WhatsAppFloatingLink } from '../src/components/WhatsAppFloatingLink'
import { siteUrl } from '../src/lib/seo'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'SAHIL Digital Marketing',
  description: 'SAHIL Digital Marketing creates business websites and digital growth plans for brands across India.',
  openGraph: { siteName: 'SAHIL Digital Marketing', type: 'website', images: ['/brand/og-image.jpg'] },
  twitter: { card: 'summary_large_image', images: ['/brand/og-image.jpg'] },
  icons: { icon: '/brand/sahil-mark.webp' },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: "try{let t=localStorage.getItem('sahil-theme');document.documentElement.classList.toggle('dark',t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))}catch{}" }} /></head><body><EnquiryProvider>{children}<WhatsAppFloatingLink /></EnquiryProvider></body></html>
}
