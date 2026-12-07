import { useEffect, useRef, useState } from 'react'
import { contactLinks } from '../data/landing'

export type TurnstileStatus = 'loading' | 'ready' | 'unavailable'

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: Record<string, unknown>) => string
      remove: (id: string) => void
      reset: (id: string) => void
    }
  }
}

export function Turnstile({ onToken, onStatus, resetKey }: { onToken: (token: string) => void, onStatus: (status: TurnstileStatus) => void, resetKey: number }) {
  const element = useRef<HTMLDivElement>(null)
  const widget = useRef<string | null>(null)
  const [siteKey, setSiteKey] = useState('')
  const [status, setStatus] = useState<TurnstileStatus>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setStatus('loading')
    onStatus('loading')
    onToken('')
    setSiteKey('')
    fetch('/api/public-config', { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Configuration request failed')
        return response.json() as Promise<{ enquiryEnabled?: boolean, turnstileSiteKey?: string }>
      })
      .then(data => {
        if (data.enquiryEnabled !== true || !data.turnstileSiteKey) throw new Error('Enquiries are disabled')
        setSiteKey(data.turnstileSiteKey)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setStatus('unavailable')
        onStatus('unavailable')
      })
    return () => controller.abort()
  }, [attempt, onStatus, onToken])

  useEffect(() => {
    if (!siteKey || !element.current) return
    let cancelled = false
    let script: HTMLScriptElement | undefined
    function fail() {
      if (cancelled) return
      onToken('')
      setStatus('unavailable')
      onStatus('unavailable')
    }
    function render() {
      if (cancelled || !element.current || !window.turnstile || widget.current) return
      try {
        widget.current = window.turnstile.render(element.current, {
          sitekey: siteKey,
          action: 'enquiry',
          callback: (token: string) => {
            if (cancelled) return
            onToken(token)
            setStatus('ready')
            onStatus('ready')
          },
          'expired-callback': () => {
            onToken('')
            setStatus('loading')
            onStatus('loading')
          },
          'error-callback': fail,
        })
      } catch { fail() }
    }
    if (window.turnstile) render()
    else {
      script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.onload = render
      script.onerror = fail
      document.head.appendChild(script)
    }
    return () => {
      cancelled = true
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current)
      widget.current = null
      if (script && !window.turnstile) script.remove()
    }
  }, [siteKey, attempt, onStatus, onToken])

  useEffect(() => {
    if (resetKey && widget.current) window.turnstile?.reset(widget.current)
  }, [resetKey])

  function retry() {
    onToken('')
    setStatus('loading')
    onStatus('loading')
    setAttempt(value => value + 1)
  }

  return <div className="turnstile-area">
    <div ref={element} />
    {status === 'loading' && <p role="status">Preparing secure enquiry form…</p>}
    {status === 'unavailable' && <div className="turnstile-error" role="alert">
      <p>Enquiries are temporarily unavailable.</p>
      <button type="button" onClick={retry}>Retry security check</button>
      <a href={`mailto:${contactLinks.email}`}>Email us</a>
      <a href={contactLinks.whatsappHref} target="_blank" rel="noopener noreferrer">WhatsApp us</a>
    </div>}
  </div>
}
