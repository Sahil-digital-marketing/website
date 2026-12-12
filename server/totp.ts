const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function base32(bytes: Uint8Array) {
  let bits = 0
  let buffer = 0
  let result = ''
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte
    bits += 8
    while (bits >= 5) { bits -= 5; result += alphabet[(buffer >>> bits) & 31] }
  }
  if (bits) result += alphabet[(buffer << (5 - bits)) & 31]
  return result
}

function fromBase32(secret: string) {
  let bits = 0
  let buffer = 0
  const bytes: number[] = []
  for (const character of secret) {
    const value = alphabet.indexOf(character)
    if (value < 0) throw new Error('Invalid authenticator secret')
    buffer = (buffer << 5) | value
    bits += 5
    if (bits >= 8) { bits -= 8; bytes.push((buffer >>> bits) & 255) }
  }
  return new Uint8Array(bytes)
}

export async function matchingStep(secret: string, code: string, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null
  const key = await crypto.subtle.importKey('raw', fromBase32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const current = Math.floor(now / 30000)
  for (const step of [current, current - 1, current + 1]) {
    const counter = new Uint8Array(8)
    new DataView(counter.buffer).setUint32(4, step)
    const hash = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter))
    const offset = hash[hash.length - 1] & 15
    const number = (((hash[offset] & 127) << 24) | (hash[offset + 1] << 16) | (hash[offset + 2] << 8) | hash[offset + 3]) % 1000000
    if (String(number).padStart(6, '0') === code) return step
  }
  return null
}
