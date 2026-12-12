# Enquiry backend

Next.js route handlers live in `app/api/`; server-only helpers, D1 schema and the
mail queue consumer live here. See [DEPLOYMENT.md](../DEPLOYMENT.md) for setup.

The form saves to D1 before acknowledging success. Both emails are queued and
retried by `mail-worker.ts`; `hostinger-mail.ts` sends them through Hostinger's
HTTPS Mail API. The dashboard reads the provider acceptance state from D1.
