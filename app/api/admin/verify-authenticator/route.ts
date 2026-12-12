import { noStore } from '../../../../server/enquiries'
import { verifyAuthenticator } from '../../../../server/authenticator'
import { clientAddress, digest, issueSession, limited, sameOrigin } from '../../../../server/security'

export const runtime = 'edge'

export async function POST(request: Request) {
  if (!sameOrigin(request)) return noStore({ error: 'Invalid request origin.' }, 403)
  try {
    const ip = await digest(clientAddress(request))
    if (await limited(`totp:${ip}`, 10, 900) || await limited('totp:admin', 30, 900)) return noStore({ error: 'Too many attempts. Try again later.' }, 429)
    const data = await request.json() as { code?: unknown }
    if (typeof data.code !== 'string' || !await verifyAuthenticator(data.code)) return noStore({ error: 'Invalid authenticator code.' }, 400)
    await issueSession(request)
    return noStore({ ok: true })
  } catch { return noStore({ error: 'Authenticator sign-in is unavailable.' }, 503) }
}
