type Mail = { to: string, subject: string, text: string, html: string }

export async function sendHostingerMail(mailboxId: string, token: string, mail: Mail) {
  if (!mailboxId || !token) throw new Error('Hostinger Mail API is not configured')

  const response = await fetch(`https://api.mail.hostinger.com/api/v1/mailboxes/${encodeURIComponent(mailboxId)}/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      to: [mail.to],
      displayName: 'SAHIL Digital Marketing',
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    }),
  })

  if (response.status === 204) return

  const error = await response.json().catch(() => null) as { code?: unknown } | null
  const code = typeof error?.code === 'string' && /^[A-Z0-9_]{1,80}$/.test(error.code) ? ` (${error.code})` : ''
  throw new Error(`Hostinger Mail API rejected the message: HTTP ${response.status}${code}`)
}
