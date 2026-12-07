import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { navigationLinks } from '../data/landing'
import { ArrowIcon } from './ArrowIcon'
import { homeSectionHref, isCurrentNavPath } from '../lib/navigation'
import { EnquiryLink } from './EnquiryLink'

export function MobileNavigation() {
  const [isOpen, setIsOpen] = useState(false)
  const [path, setPath] = useState('')
  const [mounted, setMounted] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    setMounted(true)
    setPath(window.location.pathname)
  }, [])

  useEffect(() => {
    if (!isOpen) return
    const background = [
      document.querySelector('main'),
      document.querySelector('.site-footer'),
      ...document.querySelectorAll('.site-header a, .site-header button'),
    ].filter((element): element is HTMLElement => element instanceof HTMLElement && element !== toggleRef.current)
    const priorInert = background.map(element => element.inert)
    background.forEach(element => { element.inert = true })
    document.body.classList.add('menu-open')
    panelRef.current?.querySelector<HTMLAnchorElement>('a')?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setIsOpen(false)
        toggleRef.current?.focus()
        return
      }
      if (event.key !== 'Tab') return
      const links = [...(panelRef.current?.querySelectorAll<HTMLElement>('a, button') ?? [])]
      const first = links[0]
      const last = links[links.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    function onRouteChange() {
      setPath(window.location.pathname)
      setIsOpen(false)
    }
    function onDesktop() {
      if (window.innerWidth > 900) setIsOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('popstate', onRouteChange)
    window.addEventListener('hashchange', onRouteChange)
    window.addEventListener('resize', onDesktop)
    return () => {
      background.forEach((element, index) => { element.inert = priorInert[index] })
      document.body.classList.remove('menu-open')
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('popstate', onRouteChange)
      window.removeEventListener('hashchange', onRouteChange)
      window.removeEventListener('resize', onDesktop)
    }
  }, [isOpen])

  return (
    <div className="mobile-navigation">
      <button
        ref={toggleRef}
        className="menu-toggle"
        type="button"
        aria-label={isOpen ? 'Close navigation' : 'Open navigation'}
        aria-expanded={isOpen}
        aria-controls="mobile-navigation-panel"
        onClick={() => setIsOpen((value) => !value)}
      >
        <span /><span />
      </button>
      {mounted && isOpen && createPortal(
        <div ref={panelRef} id="mobile-navigation-panel" className="mobile-navigation-panel" role="dialog" aria-modal="true" aria-label="Site navigation" data-lenis-prevent>
          <nav aria-label="Mobile navigation">
            {navigationLinks.map((link) => (
              <a href={link.href.startsWith('#') ? homeSectionHref(link.href) : link.href} key={link.href} aria-current={isCurrentNavPath(link.href, path) ? 'page' : undefined} onClick={() => setIsOpen(false)}>
                {link.label}<ArrowIcon />
              </a>
            ))}
            <EnquiryLink className="button button-primary" onClick={() => setIsOpen(false)}>Start a Project <ArrowIcon /></EnquiryLink>
          </nav>
        </div>, document.body,
      )}
    </div>
  )
}
