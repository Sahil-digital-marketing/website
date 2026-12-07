import { useEffect, useRef, useState } from 'react'
import { ArrowIcon } from '../../components/ArrowIcon'
import { fieldNotes } from '../../data/landing'
import { useReveal } from '../../lib/useReveal'
import { EditorialImage } from '../../components/EditorialImage'

export function FieldNotesSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [filter, setFilter] = useState('All')
  const topics = ['All', ...new Set(fieldNotes.map(note => note.topic))]
  const visibleNotes = filter === 'All' ? fieldNotes : fieldNotes.filter(note => note.topic === filter)
  useReveal(sectionRef)
  useEffect(() => {
    function syncFilter() {
      const topic = new URLSearchParams(window.location.search).get('noteTopic')
      setFilter(topics.includes(topic ?? '') ? topic! : 'All')
    }
    syncFilter()
    window.addEventListener('popstate', syncFilter)
    return () => window.removeEventListener('popstate', syncFilter)
  }, [])

  function selectFilter(topic: string) {
    setFilter(topic)
    const url = new URL(window.location.href)
    if (topic === 'All') url.searchParams.delete('noteTopic')
    else url.searchParams.set('noteTopic', topic)
    history.replaceState(history.state, '', url)
  }

  return (
    <section className="colour-page notes" id="notes" aria-labelledby="notes-title" ref={sectionRef}>
      <div className="section notes-inner">
        <div className="notes-head" data-reveal-group>
          <p className="section-kicker">SAHIL / FIELD NOTES · VOL. 01</p>
          <h2 id="notes-title" data-reveal>Make room for<br /><em>better ideas.</em></h2>
          <p data-reveal>Short reads on the moves, messages and measures that help ambitious brands stand out.</p>
        </div>
        <div className="notes-filters" role="group" aria-label="Filter field notes by topic">
          {topics.map(topic => <button type="button" key={topic} className={filter === topic ? 'is-active' : ''} aria-pressed={filter === topic} onClick={() => selectFilter(topic)}>{topic}{topic === 'All' && <span> {fieldNotes.length.toString().padStart(2, '0')}</span>}</button>)}
        </div>
        <ul className="notes-mosaic" aria-live="polite">
          {visibleNotes.map(note => (
            <li className="note-tile" key={note.id} data-reveal>
              <a href={`/field-notes/${note.slug}`}>
                <div className={`note-art note-art--${note.id}`}>
                  <EditorialImage image={note.image} sizes="(max-width: 760px) 90vw, (max-width: 1200px) 46vw, 32vw" />
                  <span className="note-art-label" aria-hidden="true">SAHIL / FIELD NOTE 0{fieldNotes.indexOf(note) + 1}</span>
                </div>
                <span className="note-bar">
                  <span className="note-topic">{note.topic}, {note.readTime}</span>
                  <span className="note-title">{note.title}</span>
                  <span className="note-read">Read note</span>
                  <ArrowIcon />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
