import { bindings } from './bindings'
import { db } from './enquiries'
import { base32, matchingStep } from './totp'

type AuthRow = { secret_cipher: string | null, pending_cipher: string | null, pending_expires_at: number | null, last_step: number }
const encoder = new TextEncoder()

function base64(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)) }
function unbase64(value: string) { return Uint8Array.from(atob(value), character => character.charCodeAt(0)) }

async function encryptionKey() {
  const secret = bindings().ADMIN_JWT_SECRET
  if (!secret || secret.length < 32) throw new Error('ADMIN_JWT_SECRET must be at least 32 characters')
  const source = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: encoder.encode('sahil-admin-authenticator-v1'), info: encoder.encode('totp-secret') }, source, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

async function encrypt(secret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await encryptionKey(), encoder.encode(secret)))
  return `${base64(iv)}.${base64(ciphertext)}`
}

async function decrypt(cipher: string) {
  const [iv, ciphertext] = cipher.split('.')
  if (!iv || !ciphertext) throw new Error('Invalid authenticator data')
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unbase64(iv) }, await encryptionKey(), unbase64(ciphertext)))
}

async function row() {
  return db().prepare('SELECT secret_cipher, pending_cipher, pending_expires_at, last_step FROM admin_authenticator WHERE id = 1').first<AuthRow>()
}

export async function authenticatorEnabled() { return Boolean((await row())?.secret_cipher) }

export async function beginAuthenticator() {
  if (await authenticatorEnabled()) throw new Error('Authenticator is already enabled.')
  const secret = base32(crypto.getRandomValues(new Uint8Array(20)))
  await db().prepare(`INSERT INTO admin_authenticator (id, pending_cipher, pending_expires_at) VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET pending_cipher = excluded.pending_cipher, pending_expires_at = excluded.pending_expires_at`)
    .bind(await encrypt(secret), Date.now() + 600000).run()
  return { secret }
}

export async function confirmAuthenticator(code: string) {
  const current = await row()
  if (!current?.pending_cipher || !current.pending_expires_at || current.pending_expires_at < Date.now() || current.secret_cipher) return false
  const step = await matchingStep(await decrypt(current.pending_cipher), code)
  if (step === null) return false
  const result = await db().prepare(`UPDATE admin_authenticator SET secret_cipher = pending_cipher, pending_cipher = NULL,
    pending_expires_at = NULL, last_step = ? WHERE id = 1 AND secret_cipher IS NULL AND pending_cipher = ? AND pending_expires_at > ?`)
    .bind(step, current.pending_cipher, Date.now()).run()
  return Boolean(result.meta.changes)
}

export async function verifyAuthenticator(code: string) {
  const current = await row()
  if (!current?.secret_cipher) return false
  const step = await matchingStep(await decrypt(current.secret_cipher), code)
  if (step === null || step <= current.last_step) return false
  const result = await db().prepare('UPDATE admin_authenticator SET last_step = ? WHERE id = 1 AND last_step < ? AND secret_cipher = ?')
    .bind(step, step, current.secret_cipher).run()
  return Boolean(result.meta.changes)
}

export async function disableAuthenticator(code: string) {
  if (!await verifyAuthenticator(code)) return false
  await db().prepare('UPDATE admin_authenticator SET secret_cipher = NULL, pending_cipher = NULL, pending_expires_at = NULL, last_step = -1 WHERE id = 1').run()
  return true
}
