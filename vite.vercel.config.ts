import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vinext from 'vinext'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'

// srvx's Response implementation loses inherited init fields when vinext's
// tracing wrapper passes a Response as ResponseInit. Copy the fields explicitly.
const preserveResponseStatus = {
  name: 'sahil:preserve-vercel-response-status',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (!id.replaceAll('\\', '/').endsWith('/vinext/dist/server/response-start-tracing.js')) return
    const original = 'new Response(traceResponseStartStream(response.body, onSettled), response)'
    if (!code.includes(original)) throw new Error('Review the vinext response status workaround before upgrading')
    return code.replace(original, 'new Response(traceResponseStartStream(response.body, onSettled), { status: response.status, statusText: response.statusText, headers: response.headers })')
  },
}

export default defineConfig({
  resolve: {
    alias: {
      'cloudflare:workers': fileURLToPath(new URL('./server/vercel-env.ts', import.meta.url)),
    },
  },
  plugins: [preserveResponseStatus, vinext(), tailwindcss(), nitro({ preset: 'vercel' })],
})

