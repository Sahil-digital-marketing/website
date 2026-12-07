import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import ts from 'typescript'

const source = await fs.readFile(new URL('../server/vercel-env.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
const { env } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)
const names = ['CLOUDFLARE_ACCOUNT_ID','CLOUDFLARE_API_TOKEN','CLOUDFLARE_D1_DATABASE_ID','CLOUDFLARE_MAIL_QUEUE_ID','TURNSTILE_SITE_KEY','TURNSTILE_SECRET','ADMIN_JWT_SECRET','MAIL_ENABLED']
const original = Object.fromEntries(names.map(name => [name, process.env[name]]))
const originalFetch = globalThis.fetch
try {
  names.forEach(name => { delete process.env[name] })
  assert.equal(env.MAIL_ENABLED, 'false')
  await assert.rejects(env.DB.prepare('SELECT 1').first(), /Missing server configuration/)
  names.forEach(name => { process.env[name] = 'test-configuration' })
  process.env.ADMIN_JWT_SECRET = 'x'.repeat(32)
  process.env.MAIL_ENABLED = 'true'
  assert.equal(env.MAIL_ENABLED, 'true')
  delete process.env.TURNSTILE_SECRET
  assert.equal(env.MAIL_ENABLED, 'false')
  process.env.TURNSTILE_SECRET = 'test-secret'
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) })
    return Response.json({ success: true, result: url.includes('/query') ? [{ success: true, results: [{ id: 'saved' }], meta: { changes: 1 } }] : {} })
  }
  assert.deepEqual(await env.DB.prepare('SELECT id WHERE name = ? AND budget = ?').bind('quote\'value', null).first(), { id: 'saved' })
  assert.deepEqual(calls[0].body.params, ["quote'value", null])
  assert.equal(calls[0].options.cache, 'no-store')
  assert.equal((await env.DB.prepare('UPDATE enquiries SET status = ?').bind('closed').run()).meta.changes, 1)
  await env.MAIL_QUEUE.send({ kind: 'code', code: 'test-code' })
  assert.deepEqual(calls.at(-1).body, { body: { kind: 'code', code: 'test-code' }, content_type: 'json' })
  globalThis.fetch = async () => Response.json({ success: false })
  await assert.rejects(env.DB.prepare('SELECT 1').first(), /rejected/)
  await assert.rejects(env.MAIL_QUEUE.send({ kind: 'admin' }), /rejected/)
  globalThis.fetch = async () => Response.json({ success: true, result: [{ success: false, results: [] }] })
  await assert.rejects(env.DB.prepare('SELECT 1').all(), /Database query failed/)
  globalThis.fetch = async () => new Response('unavailable', { status: 503 })
  await assert.rejects(env.DB.prepare('SELECT 1').first(), /503/)
  console.log('Vercel adapter checks passed: configuration guards, parameterized SQL, mutation metadata, queue payloads, backend failures.')
} finally {
  globalThis.fetch = originalFetch
  names.forEach(name => { if (original[name] === undefined) delete process.env[name]; else process.env[name] = original[name] })
}
