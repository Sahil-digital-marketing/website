import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowIcon } from '../../../src/components/ArrowIcon'
import { EditorialImage } from '../../../src/components/EditorialImage'
import { ServicePageLayout } from '../../../src/components/ServicePageLayout'
import { fieldNotes } from '../../../src/data/landing'
import { createPageMetadata } from '../../../src/lib/seo'

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return fieldNotes.map(note => ({ slug: note.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const note = fieldNotes.find(item => item.slug === slug)
  if (!note) return {}
  return createPageMetadata(`/field-notes/${slug}`, {
    title: `${note.title} | SAHIL Field Notes`,
    description: note.summary,
  }, 'article')
}

export default async function FieldNotePage({ params }: Props) {
  const { slug } = await params
  const note = fieldNotes.find(item => item.slug === slug)
  if (!note) notFound()
  const backHref = `/?noteTopic=${encodeURIComponent(note.topic)}#notes`

  return (
    <ServicePageLayout>
      <article className="field-note-page">
        <a className="text-link field-note-back" href={backHref}><ArrowIcon direction="right" /> Back to Field Notes</a>
        <header className="field-note-header">
          <p className="eyebrow">{note.topic} / {note.readTime}</p>
          <h1>{note.title}</h1>
          <p>{note.summary}</p>
        </header>
        <EditorialImage className="field-note-image" image={note.image} sizes="(max-width: 900px) 100vw, 900px" loading="eager" />
        <div className="field-note-body">
          <p>{note.body}</p>
          <div className="field-note-actions">
            <a className="button button-primary" href="/services/digital-growth">Explore Digital Growth <ArrowIcon /></a>
            <a className="text-link" href="/#contact">Start a Project <ArrowIcon /></a>
          </div>
        </div>
      </article>
    </ServicePageLayout>
  )
}
