# Vercel deployment

The Vercel build uses `npm run build:vercel` and Nitro's Vercel preset. The generated `.vercel/output` contains server functions, static assets and routing. `vercel.json` selects Nitro and the dedicated build command; leave the output directory override unset. The original Cloudflare build and deployment commands remain available.

## Backend configuration required before release

The Vercel functions connect to the existing Cloudflare D1 database and mail queue through authenticated server-side APIs. No SMTP credentials need to be copied to Vercel: the existing mail Worker remains the queue consumer.

Add these in the intended Vercel project's environment variable settings. Configure Production and the preview environment used for verification. Enter secrets directly in Vercel, never in Git or chat:

- `CLOUDFLARE_ACCOUNT_ID`: the account owning the existing resources.
- `CLOUDFLARE_API_TOKEN`: an account-scoped token with D1 Write and Queues Write permissions for these resources.
- `CLOUDFLARE_D1_DATABASE_ID`: the existing enquiry database ID from `cloudflare.config.ts`.
- `CLOUDFLARE_MAIL_QUEUE_ID`: the existing `sahil-mail` queue ID.
- `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET`: a widget configured for the actual Vercel and custom domain hostnames. Do not enable all hostnames unnecessarily.
- `ADMIN_JWT_SECRET`: at least 32 random characters; enter it securely in Vercel.
- `MAIL_ENABLED=true`: enable only once all backend settings are in place and mail delivery can be verified.

Missing settings keep enquiries and admin-code requests closed. Verify the existing mail consumer is deployed and its SMTP secrets still work. D1 REST requests count toward Cloudflare API limits; this adapter is intended for this site's modest enquiry volume.

## Verification

Run `npm run typecheck`, `node tools/check-vercel-adapter.mjs`, and `npm run build:vercel`. The adapter checks mock Cloudflare and do not send email or alter production records.

On a preview deployment, verify page routes and assets, then submit a real enquiry with consented contact details. Confirm its D1 reference, both emails, admin-code login, enquiry listing, status update, and deletion of the test record. Check unauthenticated admin requests return 401 and cross-origin mutations return 403. Do not promote until the real form and admin flow pass.

The dedicated Vite config includes a targeted compatibility workaround for vinext 1.4.6's response tracing with Nitro/srvx. It copies response status and headers explicitly so API errors retain their HTTP status. Review it when upgrading vinext; the build fails if the expected source changes.
