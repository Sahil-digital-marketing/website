'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Enquiry } from '../../shared/enquiry'
import { ThemeToggle } from './ThemeToggle'

type Status = 'all' | Enquiry['status']
type Counts = Record<Enquiry['status'], number>

async function api(url: string, data?: unknown, method = 'POST') {
  const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: data ? JSON.stringify(data) : undefined, cache: 'no-store' })
  const result = await response.json() as { error?: string, message?: string, enabled?: boolean, secret?: string }
  if (!response.ok) throw new Error(result.error || 'Request failed.')
  return result
}

function date(value: string) { return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) }
function Pill({ status }: { status: Enquiry['status'] }) { return <span className={`admin-pill admin-pill-${status}`}>{status}</span> }

export function AdminApp({ signedIn }: { signedIn: boolean }) {
  const [signedInNow, setSignedInNow] = useState(signedIn)
  const [method, setMethod] = useState<'app' | 'email'>('email')
  const [emailSent, setEmailSent] = useState(false)
  const [view, setView] = useState<'overview' | 'enquiries' | 'security'>('overview')
  const [status, setStatus] = useState<Status>('all')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<Enquiry[]>([])
  const [counts, setCounts] = useState<Counts>({ new: 0, contacted: 0, closed: 0 })
  const [selected, setSelected] = useState<string | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [setup, setSetup] = useState<{ secret: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const load = useCallback(async (search: string, filter: Status) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ q: search, status: filter })
      const response = await fetch(`/api/admin/enquiries?${params}`, { cache: 'no-store' })
      if (response.status === 401) { setSignedInNow(false); return }
      if (!response.ok) throw new Error('Could not load enquiries.')
      const result = await response.json() as { enquiries: Enquiry[], counts: Counts }
      setItems(result.enquiries)
      setCounts(result.counts)
      setSelected(current => result.enquiries.some(item => item.id === current) ? current : result.enquiries[0]?.id || null)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not load enquiries.') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    if (!signedInNow) return
    const timer = setTimeout(() => void load(query, status), 250)
    return () => clearTimeout(timer)
  }, [signedInNow, load, query, status])
  useEffect(() => {
    if (signedInNow) void api('/api/admin/authenticator', undefined, 'GET').then(result => setEnabled(Boolean(result.enabled))).catch(() => setMessage('Could not load security settings.'))
  }, [signedInNow])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setMessage('')
    try {
      const form = new FormData(event.currentTarget)
      if (method === 'app') { await api('/api/admin/verify-authenticator', { code: form.get('code') }); setSignedInNow(true) }
      else if (emailSent) { await api('/api/admin/verify-code', { code: form.get('code') }); setSignedInNow(true) }
      else { const result = await api('/api/admin/request-code', { email: form.get('email') }); setEmailSent(true); setMessage(result.message || 'Check your email for a code.') }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not sign in.') }
    finally { setBusy(false) }
  }

  async function changeStatus(id: string, next: Enquiry['status']) {
    setBusy(true); setMessage('')
    try { await api(`/api/admin/enquiries/${id}`, { status: next }, 'PATCH'); await load(query, status); setMessage('Enquiry status updated.') }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not update enquiry.') }
    finally { setBusy(false) }
  }
  async function remove(id: string) {
    if (!window.confirm('Delete this enquiry permanently? This cannot be undone.')) return
    setBusy(true); setMessage('')
    try { await api(`/api/admin/enquiries/${id}`, undefined, 'DELETE'); await load(query, status); setMessage('Enquiry deleted.') }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not delete enquiry.') }
    finally { setBusy(false) }
  }
  async function signOut() {
    try { await api('/api/admin/logout'); setSignedInNow(false); setItems([]); setSetup(null); setMessage('') }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not sign out.') }
  }
  async function beginSetup() {
    setBusy(true); setMessage('')
    try { const result = await api('/api/admin/authenticator', { action: 'begin' }); if (result.secret) setSetup({ secret: result.secret }) }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not start setup.') }
    finally { setBusy(false) }
  }
  async function updateAuthenticator(event: FormEvent<HTMLFormElement>, action: 'confirm' | 'disable') {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true); setMessage('')
    try {
      await api('/api/admin/authenticator', { action, code: new FormData(form).get('code') })
      setEnabled(action === 'confirm'); setSetup(null)
      setMessage(action === 'confirm' ? 'Authenticator is ready. You can sign in with app codes.' : 'Authenticator disabled. Use email codes to sign in.')
      form.reset()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not update authenticator.') }
    finally { setBusy(false) }
  }

  const active = items.find(item => item.id === selected)
  const total = counts.new + counts.contacted + counts.closed
  const statuses = ['all', 'new', 'contacted', 'closed'] as const

  return <main className="admin-page">
    {!signedInNow ? <div className="admin-signin-shell"><section className="admin-signin-intro"><a className="admin-brand" href="/">SAHIL <span>Digital Marketing</span></a><p className="eyebrow">Private workspace</p><h1>Your enquiries, in one place.</h1><p>Review new requests, track follow-ups, and keep project conversations moving.</p><div className="admin-signin-note">✦ &nbsp;Secure access for the SAHIL team</div></section><section className="admin-signin-card" aria-labelledby="signin-heading"><div className="admin-card-top"><span className="eyebrow">Admin access</span><ThemeToggle /></div><h2 id="signin-heading">Welcome back</h2><p>Choose how you want to sign in.</p><div className="admin-methods" aria-label="Sign-in method"><button type="button" className={method === 'app' ? 'active' : ''} aria-pressed={method === 'app'} onClick={() => { setMethod('app'); setMessage('') }}>Authenticator app</button><button type="button" className={method === 'email' ? 'active' : ''} aria-pressed={method === 'email'} onClick={() => { setMethod('email'); setMessage('') }}>Email code</button></div><form className="admin-form" onSubmit={signIn}>{method === 'app' ? <><label htmlFor="app-code">Six-digit app code</label><input id="app-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required /><p className="admin-help">Open your authenticator app. To set it up, first sign in by email, then open Security.</p></> : emailSent ? <><label htmlFor="email-code">Code sent to your email</label><input id="email-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required /><button type="button" className="admin-link" onClick={() => { setEmailSent(false); setMessage('') }}>Use a different email</button></> : <><label htmlFor="admin-email">Admin email</label><input id="admin-email" name="email" type="email" autoComplete="email" placeholder="name@company.com" required /><p className="admin-help">We’ll send a one-time code to the authorized address.</p></>}<button className="admin-primary" disabled={busy}>{busy ? 'Please wait…' : method === 'email' && !emailSent ? 'Send email code' : 'Sign in'}</button></form><p className="admin-signin-footer">Protected admin workspace · <a href="/">Back to website</a></p></section></div> : <div className="admin-layout"><aside className="admin-sidebar"><a className="admin-brand" href="/">SAHIL <span>Digital Marketing</span></a><div className="admin-sidebar-label">Workspace</div><nav aria-label="Admin navigation"><button className={view === 'overview' ? 'active' : ''} onClick={() => setView('overview')}>Overview</button><button className={view === 'enquiries' ? 'active' : ''} onClick={() => setView('enquiries')}>Enquiries <span>{counts.new}</span></button><button className={view === 'security' ? 'active' : ''} onClick={() => setView('security')}>Security</button></nav><div className="admin-sidebar-bottom"><p>SAHIL Admin</p><span>Private workspace</span><button type="button" onClick={() => void signOut()}>Sign out</button></div></aside><div className="admin-main"><header className="admin-topbar"><div><span>SAHIL / ADMIN</span><strong>{view === 'overview' ? 'Overview' : view === 'enquiries' ? 'Enquiries' : 'Security'}</strong></div><div><a href="/" target="_blank" rel="noreferrer">View website ↗</a><ThemeToggle /></div></header><div className="admin-body">
      {view === 'security' ? <section className="admin-security"><div className="admin-page-heading"><span className="eyebrow">Account protection</span><h1>Sign-in settings</h1><p>Manage how you access this private dashboard.</p></div><div className="admin-security-card"><div className="admin-security-icon" aria-hidden="true">✳</div><div><h2>Authenticator app</h2><p>Generate a new code every 30 seconds with a free authenticator app. Email codes remain available as a backup.</p><span className={`admin-security-state ${enabled ? 'enabled' : ''}`}>{enabled ? 'Enabled' : 'Not set up'}</span></div></div>{!enabled && !setup && <button className="admin-primary admin-setup-button" type="button" disabled={busy} onClick={() => void beginSetup()}>Set up authenticator</button>}{setup && <div className="admin-setup-panel"><h3>Add SAHIL Admin to your app</h3><ol><li>Choose to add an account manually in your authenticator app.</li><li>Enter this setup key and select time-based codes.</li><li>Enter the six-digit code shown in the app.</li></ol><div className="admin-secret"><span>Setup key</span><code>{setup.secret}</code><button type="button" onClick={() => void navigator.clipboard.writeText(setup.secret).then(() => setMessage('Setup key copied.')).catch(() => setMessage('Could not copy the key.'))}>Copy key</button></div><p className="admin-help">Account: info@sahildigitalmarketing.com · Keep this key private.</p><form className="admin-form" onSubmit={event => void updateAuthenticator(event, 'confirm')}><label htmlFor="setup-code">Code from your app</label><input id="setup-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /><button className="admin-primary" disabled={busy}>Enable authenticator</button></form></div>}{enabled && <div className="admin-setup-panel"><h3>Remove authenticator</h3><p>Enter a current app code to remove it. Email sign-in will still work.</p><form className="admin-form" onSubmit={event => void updateAuthenticator(event, 'disable')}><label htmlFor="disable-code">Current app code</label><input id="disable-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /><button className="admin-danger" disabled={busy}>Disable authenticator</button></form></div>}</section> : <><div className="admin-page-heading"><span className="eyebrow">Enquiry workspace</span><h1>{view === 'overview' ? 'Good to see you.' : 'All enquiries'}</h1><p>{view === 'overview' ? 'Here’s what needs your attention.' : 'Search, review, and update project requests.'}</p></div><div className="admin-summary">{([['Total enquiries', total, 'all', 'All time'], ['New requests', counts.new, 'new', 'Needs review'], ['Contacted', counts.contacted, 'contacted', 'Follow-up underway'], ['Closed', counts.closed, 'closed', 'Completed']] as const).map(([label, count, filter, hint]) => <button type="button" key={label} onClick={() => { setStatus(filter); setView('enquiries') }}><span>{label}</span><strong>{count}</strong><small>{hint}</small></button>)}</div><section className="admin-workspace" aria-labelledby="inbox-heading"><div className="admin-workspace-head"><div><span className="eyebrow">Inbox</span><h2 id="inbox-heading">{view === 'overview' ? 'Recent enquiries' : 'Enquiry inbox'}</h2></div><button type="button" disabled={loading} onClick={() => void load(query, status)}>↻ Refresh</button></div><div className="admin-toolbar"><label htmlFor="admin-search">Search enquiries<input id="admin-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Name, email, service or reference" /></label><div className="admin-filters" aria-label="Filter by status">{statuses.map(filter => <button type="button" key={filter} className={status === filter ? 'active' : ''} aria-pressed={status === filter} onClick={() => setStatus(filter)}>{filter === 'all' ? 'All' : filter[0].toUpperCase() + filter.slice(1)}</button>)}</div></div><div className="admin-inbox"><div className="admin-enquiry-list" aria-label="Enquiries">{loading && items.length === 0 ? <div className="admin-empty">Loading enquiries…</div> : items.length === 0 ? <div className="admin-empty"><strong>No enquiries found</strong><span>Try another search or status filter.</span></div> : items.map(item => <button type="button" key={item.id} className={`admin-enquiry ${selected === item.id ? 'active' : ''}`} aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}><span className="admin-enquiry-top"><strong>{item.name}</strong><Pill status={item.status} /></span><span>{item.service}</span><small>{date(item.created_at)}</small></button>)}{items.length === 200 && <p className="admin-list-limit">Showing the latest 200. Search to find older requests.</p>}</div><div className="admin-enquiry-detail">{active ? <><div className="admin-detail-heading"><div><span className="eyebrow">Enquiry details</span><h3>{active.name}</h3><p>{active.service} · {date(active.created_at)}</p></div><Pill status={active.status} /></div><div className="admin-detail-actions"><a href={`mailto:${active.email}`}>Reply by email ↗</a>{active.phone && <a href={`tel:${active.phone}`}>Call ↗</a>}</div><div className="admin-detail-section"><h4>Project request</h4><p className="admin-project">{active.project}</p></div><div className="admin-detail-section"><h4>Contact & project</h4><dl>{[['Email', active.email], ['Phone', active.phone], ['Company', active.company], ['Package', active.package_id], ['Budget', active.budget], ['Timeline', active.timeline], ['Reference', active.id]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl></div><div className="admin-detail-section"><h4>Delivery status</h4><dl><div><dt>Admin email</dt><dd>{active.admin_email_state}{active.admin_email_error && <span className="admin-delivery-error"> · {active.admin_email_error}</span>}</dd></div><div><dt>Client email</dt><dd>{active.client_email_state}{active.client_email_error && <span className="admin-delivery-error"> · {active.client_email_error}</span>}</dd></div></dl></div><div className="admin-detail-footer"><label htmlFor="admin-status">Status<select id="admin-status" value={active.status} disabled={busy} onChange={event => void changeStatus(active.id, event.target.value as Enquiry['status'])}><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option></select></label><button type="button" className="admin-delete" disabled={busy} onClick={() => void remove(active.id)}>Delete enquiry</button></div></> : <div className="admin-empty"><strong>Select an enquiry</strong><span>Its details will appear here.</span></div>}</div></div></section></>}
    </div></div></div>}
    {message && <div className="admin-toast" role="status">{message}<button type="button" aria-label="Dismiss message" onClick={() => setMessage('')}>×</button></div>}
  </main>
}
