import { createPageMetadata } from '../lib/seo'

const pageCopy: Record<string, { title: string, description: string }> = {
  '/': {
    title: 'SAHIL Digital Marketing | Websites & Digital Growth in India',
    description: 'SAHIL Digital Marketing builds business websites and practical digital marketing plans to help brands across India get seen, earn trust and bring in enquiries.',
  },
  '/about': {
    title: 'About Us | SAHIL Digital Marketing',
    description: 'Get to know SAHIL Digital Marketing, our approach, vision and mission, and how to start a project.',
  },
  '/process': {
    title: 'Our Process | SAHIL Digital Marketing',
    description: 'See how SAHIL Digital Marketing moves from discovery and an agreed plan to delivery, review and the next informed step.',
  },
  '/services': {
    title: 'Our Services | SAHIL Digital Marketing',
    description: 'Explore Website Development and Digital Growth services from SAHIL Digital Marketing. Compare website packages and monthly growth plans.',
  },
  '/services/website-development': {
    title: 'Website Development & Packages | SAHIL Digital Marketing',
    description: 'Explore landing pages from ₹5,000, business websites from ₹15,000 and e-commerce packages from ₹15,000. Compare features and discuss your project.',
  },
  '/services/digital-growth': {
    title: 'Digital Growth Packages | SAHIL Digital Marketing',
    description: 'Compare Basic, Popular and Premium monthly Digital Growth plans for social content, reels, strategy, reporting and selected SEO and Google Ads support.',
  },
}

export const pageMetadata = Object.fromEntries(
  Object.entries(pageCopy).map(([path, content]) => [path, createPageMetadata(path, content)]),
)
