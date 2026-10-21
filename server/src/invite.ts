import { createHmac, timingSafeEqual } from 'node:crypto'

// QR friend invites: a code only the trainer showing it could have produced.
// token = HMAC-SHA256(INVITE_SECRET, "<inviter user id>:<expiry ms>"), valid for 10 minutes.
const TTL_MS = 10 * 60 * 1000
const secret = () => process.env.INVITE_SECRET!

const sign = (userId: string, exp: number) => createHmac('sha256', secret()).update(`${userId}:${exp}`).digest('base64url')

export function createInvite(userId: string, now = Date.now()) {
  const exp = now + TTL_MS
  return { exp, token: sign(userId, exp) }
}

export function verifyInvite(userId: string, exp: number, token: string, now = Date.now()) {
  if (!Number.isFinite(exp) || exp < now || exp > now + TTL_MS + 60_000) return false
  const expected = Buffer.from(sign(userId, exp))
  const given = Buffer.from(token ?? '')
  return expected.length === given.length && timingSafeEqual(expected, given)
}
