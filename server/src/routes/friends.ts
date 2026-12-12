import { Hono } from 'hono'
import { and, eq, inArray, or, sql } from 'drizzle-orm'
import { db } from '../db/client'
import { friendships, liveSessions, profiles } from '../db/schema'
import { requireUser, type AuthVars } from '../auth'
import { createInvite, verifyInvite } from '../invite'
import { isTraining } from '../presenceRules'
import { friendLive } from '../liveRules'

// Friends are addressed by trainer name; user ids never leave the server.
const MAX_FRIENDS = 100
const MAX_PENDING_OUT = 30

const friends = new Hono<{ Variables: AuthVars }>()
friends.use('*', requireUser)

const findByUsername = async (name: string) =>
  (await db.select().from(profiles).where(sql`lower(${profiles.username}) = lower(${name})`).limit(1))[0] ?? null

// The row between two users, in either direction.
const pairRow = async (a: string, b: string) =>
  (
    await db
      .select()
      .from(friendships)
      .where(or(and(eq(friendships.requesterId, a), eq(friendships.addresseeId, b)), and(eq(friendships.requesterId, b), eq(friendships.addresseeId, a))))
      .limit(1)
  )[0] ?? null

const card = (p: typeof profiles.$inferSelect) => ({
  username: p.username,
  partnerSpecies: p.partnerSpecies,
  avatarSpecies: p.avatarSpecies,
  frame: p.frame,
  partnerName: p.partnerName,
  partnerLevel: p.partnerLevel,
})

// Everything the Friends screen needs in one call.
friends.get('/', async (c) => {
  const me = c.get('userId')!
  const rows = await db
    .select({ f: friendships, p: profiles })
    .from(friendships)
    .innerJoin(
      profiles,
      sql`${profiles.userId} = case when ${friendships.requesterId} = ${me} then ${friendships.addresseeId} else ${friendships.requesterId} end`,
    )
    .where(or(eq(friendships.requesterId, me), eq(friendships.addresseeId, me)))

  // only friends see each other's training status, never pending requests
  const now = Date.now()
  const accepted = rows.filter((r) => r.f.status === 'accepted').map((r) => ({ ...card(r.p), since: r.f.respondedAt, training: isTraining(r.p.trainingUntil, now) }))
  const incoming = rows.filter((r) => r.f.status === 'pending' && r.f.addresseeId === me).map((r) => ({ ...card(r.p), sentAt: r.f.createdAt }))
  const outgoing = rows.filter((r) => r.f.status === 'pending' && r.f.requesterId === me).map((r) => ({ ...card(r.p), sentAt: r.f.createdAt }))
  const byName = (a: { username: string }, b: { username: string }) => a.username.localeCompare(b.username)
  return c.json({ friends: accepted.sort(byName), incoming, outgoing })
})

// GET /friends/live — which friends are in a session right now: { now, friends: [{ username, mode, running, endsAt }] }.
// Accepted friends only, and only the minimal projection from friendLive(); everyone else is left out. `endsAt` is
// in server ms; `now` is the server clock so the app can count down correctly whatever its own clock says.
friends.get('/live', async (c) => {
  const ids = await friendIds(c.get('userId')!)
  const now = Date.now()
  if (!ids.length) return c.json({ now, friends: [] })
  const rows = await db
    .select({ username: profiles.username, trainingUntil: profiles.trainingUntil, state: liveSessions.state })
    .from(profiles)
    .leftJoin(liveSessions, eq(liveSessions.userId, profiles.userId))
    .where(inArray(profiles.userId, ids))
  const live = rows.flatMap((r) => {
    const status = friendLive(r.state, r.trainingUntil, now)
    return status ? [{ username: r.username, ...status }] : []
  })
  return c.json({ now, friends: live })
})

// Send a request. If they already asked you, this accepts it instead.
friends.post('/requests', async (c) => {
  const me = c.get('userId')!
  const { username } = await c.req.json<{ username?: string }>()
  const target = username ? await findByUsername(username) : null
  if (!target) return c.json({ error: 'not_found', message: 'No trainer goes by that name.' }, 404)
  if (target.userId === me) return c.json({ error: 'self', message: 'That’s you!' }, 400)

  const existing = await pairRow(me, target.userId)
  if (existing?.status === 'accepted') return c.json({ error: 'already_friends', message: `You’re already friends with @${target.username}.` }, 409)
  if (existing && existing.requesterId === me) return c.json({ status: 'pending' })
  if (existing) {
    await db
      .update(friendships)
      .set({ status: 'accepted', respondedAt: new Date() })
      .where(and(eq(friendships.requesterId, target.userId), eq(friendships.addresseeId, me)))
    return c.json({ status: 'accepted' })
  }

  const [{ n: friendCount }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(friendships)
    .where(and(eq(friendships.status, 'accepted'), or(eq(friendships.requesterId, me), eq(friendships.addresseeId, me))))
  if (friendCount >= MAX_FRIENDS) return c.json({ error: 'limit', message: `You can have up to ${MAX_FRIENDS} friends.` }, 400)
  const [{ n: pendingOut }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(friendships)
    .where(and(eq(friendships.status, 'pending'), eq(friendships.requesterId, me)))
  if (pendingOut >= MAX_PENDING_OUT) return c.json({ error: 'limit', message: 'Too many requests waiting. Cancel some first.' }, 400)

  await db.insert(friendships).values({ requesterId: me, addresseeId: target.userId }).onConflictDoNothing()
  return c.json({ status: 'pending' }, 201)
})

// Your QR invite: { username, exp, token }. The app encodes it as pokefocus://add?...
friends.get('/invite', async (c) => {
  const me = c.get('userId')!
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, me)).limit(1)
  if (!profile) return c.json({ error: 'username_required' }, 400)
  return c.json({ username: profile.username, ...createInvite(me) })
})

// Scanned someone's QR in person: a valid signed invite makes you friends at once.
friends.post('/connect', async (c) => {
  const me = c.get('userId')!
  const { username, exp, token } = await c.req.json<{ username?: string; exp?: number; token?: string }>()
  const inviter = username ? await findByUsername(username) : null
  if (!inviter || !verifyInvite(inviter.userId, Number(exp), token ?? '')) {
    return c.json({ error: 'invalid_invite', message: 'That code has expired. Ask them to show it again.' }, 400)
  }
  if (inviter.userId === me) return c.json({ error: 'self', message: 'That’s your own code!' }, 400)

  const existing = await pairRow(me, inviter.userId)
  if (existing?.status === 'accepted') return c.json({ status: 'accepted', username: inviter.username })
  if (existing) {
    await db
      .update(friendships)
      .set({ status: 'accepted', respondedAt: new Date() })
      .where(and(eq(friendships.requesterId, existing.requesterId), eq(friendships.addresseeId, existing.addresseeId)))
  } else {
    await db.insert(friendships).values({ requesterId: me, addresseeId: inviter.userId, status: 'accepted', respondedAt: new Date() })
  }
  return c.json({ status: 'accepted', username: inviter.username })
})

// Accept a request someone sent you.
friends.post('/requests/:username/accept', async (c) => {
  const me = c.get('userId')!
  const from = await findByUsername(c.req.param('username'))
  if (!from) return c.json({ error: 'not_found', message: 'That request no longer exists.' }, 404)
  const updated = await db
    .update(friendships)
    .set({ status: 'accepted', respondedAt: new Date() })
    .where(and(eq(friendships.requesterId, from.userId), eq(friendships.addresseeId, me), eq(friendships.status, 'pending')))
    .returning()
  if (!updated.length) return c.json({ error: 'not_found', message: 'That request no longer exists.' }, 404)
  return c.json({ status: 'accepted' })
})

// Decline an incoming request, cancel an outgoing one, or remove a friend: all delete the pair.
friends.delete('/:username', async (c) => {
  const me = c.get('userId')!
  const other = await findByUsername(c.req.param('username'))
  if (other) {
    await db
      .delete(friendships)
      .where(
        or(and(eq(friendships.requesterId, me), eq(friendships.addresseeId, other.userId)), and(eq(friendships.requesterId, other.userId), eq(friendships.addresseeId, me))),
      )
  }
  return c.json({ ok: true })
})

export default friends

// Ids of everyone the user is friends with (accepted only).
export async function friendIds(me: string) {
  const rows = await db
    .select({ requesterId: friendships.requesterId, addresseeId: friendships.addresseeId })
    .from(friendships)
    .where(and(eq(friendships.status, 'accepted'), or(eq(friendships.requesterId, me), eq(friendships.addresseeId, me))))
  return rows.map((r) => (r.requesterId === me ? r.addresseeId : r.requesterId))
}
