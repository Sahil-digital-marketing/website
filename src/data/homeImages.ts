export type HomeImage = {
  src: string
  srcSet: string
  width: number
  height: number
  alt: string
  mobileSrcSet?: string
}

function photo(name: string, alt: string, directory = 'home', height = 1024): HomeImage {
  const base = `/images/${directory}/${name}`
  return {
    src: `${base}-960.webp`,
    srcSet: `${base}-480.webp 480w, ${base}-960.webp 960w, ${base}-1536.webp 1536w`,
    width: 1536,
    height,
    alt,
  }
}

// Illustrative editorial scenes, not client work or photographs of SAHIL staff.
export const homeImages = {
  hero: {
    ...photo('studio-hero-v2', 'Two people reviewing a website on a laptop and phone', 'home', 864),
    mobileSrcSet: '/images/home/studio-hero-mobile-v2-480.webp 480w, /images/home/studio-hero-mobile-v2-960.webp 960w',
  },
  social: photo('social-community-v2', 'Two small-business creators reviewing audience responses on a phone'),
  seo: photo('seo-intent-map-v2', 'Search page and keyword groups mapped beside a laptop'),
  ads: photo('ads-conversion-review-v2', 'Marketer reviewing a campaign flow and landing page on laptop and phone'),
  content: photo('content-planning-v2', 'Editorial planner arranging a story across several content formats'),
  analytics: photo('analytics-review-v2', 'Marketer comparing campaign trends with a printed report'),
  web: photo('website-responsive-design-v2', 'The same example website shown on desktop and mobile screens', 'home', 1152),
  growth: photo('growth-campaign-planning-v2', 'Marketer arranging a content calendar, reel ideas and a progress report', 'home', 1152),
  contact: photo('contact-brief-v2', 'An open project brief, notebook and phone on a daylight desk', 'home', 1152),
  discovery: photo('project-discovery-session', 'Workshop participants arranging sticky notes on a whiteboard'),
}

// Illustrative generated scenes. These do not depict clients or SAHIL staff.
export const pageImages = {
  servicesHero: photo('services-overview', 'A small business team reviewing product photography and a website in a blue-lit studio', 'pages'),
  servicesWeb: photo('services-web', 'A designer checking a responsive website on a phone beside desktop layouts and paper wireframes', 'pages'),
  servicesGrowth: photo('services-growth', 'A studio team photographing a handmade product for digital content', 'pages'),
  aboutHero: photo('about-hero', 'Hands arranging color studies, photographic selects and sketches around a studio table', 'pages'),
  aboutStory: photo('about-story', 'A business owner and a strategist discussing ideas across a studio table', 'pages'),
  webDetail: photo('web-detail', 'Two web designers reviewing a responsive website on a tablet and desktop', 'pages'),
  growthDetail: photo('growth-detail', 'Two content planners reviewing photographic selects and notes at a studio table', 'pages'),
}
