import type { MetadataRoute } from 'next'
import { pageMetadata } from '../src/data/pageMetadata'
import { fieldNotes } from '../src/data/landing'
import { absoluteSiteUrl } from '../src/lib/seo'

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [...Object.keys(pageMetadata), '/privacy']
  const notes = fieldNotes.map(note => `/field-notes/${note.slug}`)

  return [...pages, ...notes].map(path => ({ url: absoluteSiteUrl(path) }))
}
