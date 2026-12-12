import assert from 'node:assert/strict'
import { sendHostingerMail } from '../server/hostinger-mail.ts'

const originalFetch = globalThis.fetch
const mail = {
  to: 'recipient@example.com',
  subject: 'Test enquiry',
  text: 'Plain message',
  html: '<p>Plain message</p>',
}

try {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.mail.hostinger.com/api/v1/mailboxes/mailbox-1/send')
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.Authorization, 'Bearer test-token')
    assert.deepEqual(JSON.parse(options.body), {
      to: ['recipient@example.com'],
      displayName: 'SAHIL Digital Marketing',
      subject: 'Test enquiry',
      text: 'Plain message',
      html: '<p>Plain message</p>',
    })
    return new Response(null, { status: 204 })
  }
  await sendHostingerMail('mailbox-1', 'test-token', mail)

  globalThis.fetch = async () => Response.json({ code: 'ERR_INVALID_TOKEN', error: 'Denied' }, { status: 401 })
  await assert.rejects(sendHostingerMail('mailbox-1', 'test-token', mail), /HTTP 401 \(ERR_INVALID_TOKEN\)/)
  await assert.rejects(sendHostingerMail('mailbox-1', '', mail), /not configured/)
  console.log('Hostinger mail send checks passed')
} finally {
  globalThis.fetch = originalFetch
}
