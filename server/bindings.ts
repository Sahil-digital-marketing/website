import { env } from 'cloudflare:workers'

export type MailMessage = { kind: 'admin' | 'client' | 'code', enquiryId?: string, code?: string }

export type Bindings = {
  DB: D1Database
  MAIL_QUEUE: Queue<MailMessage>
  MAIL_ENABLED: string
  TURNSTILE_SECRET: string
  TURNSTILE_SITE_KEY: string
  ADMIN_JWT_SECRET: string
}

export function bindings() { return env as unknown as Bindings }
