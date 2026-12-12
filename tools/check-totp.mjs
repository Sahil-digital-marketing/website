import assert from 'node:assert/strict'
import { base32, matchingStep } from '../server/totp.ts'

// RFC 6238 Appendix B SHA-1 vectors, with the final six digits used by this app.
const secret = base32(new TextEncoder().encode('12345678901234567890'))
assert.equal(secret, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
const vectors = [
  [59, '287082'],
  [1111111109, '081804'],
  [1111111111, '050471'],
  [1234567890, '005924'],
  [2000000000, '279037'],
  [20000000000, '353130'],
]
for (const [seconds, code] of vectors) {
  assert.equal(await matchingStep(secret, code, seconds * 1000), Math.floor(seconds / 30))
}
assert.equal(await matchingStep(secret, '12345', 59000), null)
assert.equal(await matchingStep(secret, '000000', 59000), null)
console.log('TOTP RFC 6238 vectors passed')
