import { noStore } from '../../../../server/enquiries'
import { authenticatorEnabled, beginAuthenticator, confirmAuthenticator, disableAuthenticator } from '../../../../server/authenticator'
import { clientAddress, digest, isAdmin, limited, sameOrigin } from '../../../../server/security'

export const runtime = 'edge'

export async function GET() {
  if (!await isAdmin()) return noStore({ error: 'Unauthorized.' }, 401)
  try { return noStore({ enabled: await authenticatorEnabled() }) }
  catch { return noStore({ error: 'Authenticator settings are unavailable.' }, 503) }
}

export async function POST(request: Request) {
  if (!await isAdmin()) return noStore({ error: 'Unauthorized.' }, 401)
  if (!sameOrigin(request)) return noStore({ error: 'Invalid request origin.' }, 403)
  try {
    const data = await request.json() as { action?: unknown, code?: unknown }
    const action = data.action
    if (action === 'begin') return noStore(await beginAuthenticator())
    if (action !== 'confirm' && action !== 'disable') return noStore({ error: 'Invalid action.' }, 400)
    const ip = await digest(clientAddress(request))
    if (await limited(`authenticator:${ip}`, 10, 900)) return noStore({ error: 'Too many attempts. Try again later.' }, 429)
    const code = typeof data.code === 'string' ? data.code : ''
    const ok = action === 'confirm' ? await confirmAuthenticator(code) : await disableAuthenticator(code)
    return ok ? noStore({ ok: true }) : noStore({ error: 'Invalid or expired code.' }, 400)
  } catch { return noStore({ error: 'Could not update authenticator settings.' }, 503) }
}
