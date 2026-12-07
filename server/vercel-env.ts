type QueryResult<T = Record<string, unknown>> = {
  success: boolean
  results: T[]
  meta: { changes?: number, [key: string]: unknown }
}

function required(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`Missing server configuration: ${name}`)
  return value
}

async function cloudflare<T>(path: string, body: unknown): Promise<T> {
  const account = required('CLOUDFLARE_ACCOUNT_ID')
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${required('CLOUDFLARE_API_TOKEN')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error(`Backend service returned ${response.status}`)
  const data = await response.json() as { success?: boolean, result?: T }
  if (data.success !== true || data.result === undefined) throw new Error('Backend service rejected the request')
  return data.result
}

class RemoteStatement {
  constructor(private readonly sql: string, private readonly params: unknown[] = []) {}

  bind(...params: unknown[]) { return new RemoteStatement(this.sql, params) }

  private async execute<T>() {
    const database = encodeURIComponent(required('CLOUDFLARE_D1_DATABASE_ID'))
    const result = await cloudflare<QueryResult<T>[]>(`d1/database/${database}/query`, { sql: this.sql, params: this.params })
    if (!result[0]?.success) throw new Error('Database query failed')
    return result[0]
  }

  async first<T = Record<string, unknown>>() {
    const result = await this.execute<T>()
    return result.results[0] ?? null
  }

  all<T = Record<string, unknown>>() { return this.execute<T>() }
  run() { return this.execute() }
}

const backendKeys = [
  'CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_D1_DATABASE_ID',
  'CLOUDFLARE_MAIL_QUEUE_ID', 'TURNSTILE_SITE_KEY', 'TURNSTILE_SECRET', 'ADMIN_JWT_SECRET',
]

// Resolve secrets at request time, never into the browser bundle or build output.
export const env = {
  get MAIL_ENABLED() {
    return process.env.MAIL_ENABLED === 'true' && backendKeys.every(name => Boolean(process.env[name]))
      && (process.env.ADMIN_JWT_SECRET?.length || 0) >= 32 ? 'true' : 'false'
  },
  get TURNSTILE_SITE_KEY() { return process.env.TURNSTILE_SITE_KEY || '' },
  get TURNSTILE_SECRET() { return process.env.TURNSTILE_SECRET || '' },
  get ADMIN_JWT_SECRET() { return process.env.ADMIN_JWT_SECRET || '' },
  DB: { prepare(sql: string) { return new RemoteStatement(sql) } },
  MAIL_QUEUE: {
    async send(body: unknown) {
      const queue = encodeURIComponent(required('CLOUDFLARE_MAIL_QUEUE_ID'))
      await cloudflare(`queues/${queue}/messages`, { body, content_type: 'json' })
    },
  },
}
