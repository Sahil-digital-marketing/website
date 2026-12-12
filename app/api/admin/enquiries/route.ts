import { db, noStore } from '../../../../server/enquiries'
import { isAdmin } from '../../../../server/security'

export const runtime = 'edge'

export async function GET(request: Request) {
  if (!await isAdmin()) return noStore({ error: 'Unauthorized.' }, 401)
  const url = new URL(request.url)
  const query = (url.searchParams.get('q') || '').slice(0, 100).trim().replace(/[\\%_]/g, '\\$&')
  const status = url.searchParams.get('status')
  const filter = status === 'new' || status === 'contacted' || status === 'closed' ? status : null
  const rows = await db().prepare(`SELECT * FROM enquiries WHERE
    (name LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\' OR service LIKE ? ESCAPE '\\' OR id LIKE ? ESCAPE '\\')
    AND (? IS NULL OR status = ?) ORDER BY created_at DESC LIMIT 200`).bind(...Array(4).fill(`%${query}%`), filter, filter).all()
  const totals = await db().prepare('SELECT status, COUNT(*) AS count FROM enquiries GROUP BY status').all<{ status: 'new' | 'contacted' | 'closed', count: number }>()
  const counts = { new: 0, contacted: 0, closed: 0 }
  for (const item of totals.results) counts[item.status] = item.count
  return noStore({ enquiries: rows.results, counts })
}
