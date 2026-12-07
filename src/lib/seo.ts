import type { Metadata } from 'next'

export const siteUrl = 'https://www.sahildigitalmarketing.com'

export function absoluteSiteUrl(path: string) {
  return new URL(path, siteUrl).toString()
}

export function createPageMetadata(
  path: string,
  content: { title: string, description: string },
  type: 'website' | 'article' = 'website',
): Metadata {
  const url = absoluteSiteUrl(path)
  const image = absoluteSiteUrl('/brand/og-image.jpg')

  return {
    ...content,
    alternates: { canonical: url },
    openGraph: {
      ...content,
      url,
      type,
      siteName: 'SAHIL Digital Marketing',
      images: [image],
    },
    twitter: {
      ...content,
      card: 'summary_large_image',
      images: [image],
    },
  }
}
