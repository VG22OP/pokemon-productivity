import { Hono } from 'hono'
import { and, eq, gte, lte } from 'drizzle-orm'
import { db } from '../db/client'
import { focusSessions } from '../db/schema'
import { requireUser, type AuthVars } from '../auth'
import { checkSession, overlaps, OVERLAP_WINDOW_MS, type Rejection, type SessionInput } from '../sessionRules'

const sessions = new Hono<{ Variables: AuthVars }>()
sessions.use('*', requireUser)

// The caller's own accepted sessions, oldest first. This is the one record of how much a trainer has
// studied: the app builds every study-hours number (profile, heatmap, shields, league) from it, so they
// always match the leaderboard, which sums the same rows.
sessions.get('/', async (c) => {
  const rows = await db
    .select({ id: focusSessions.id, minutes: focusSessions.minutes, endedAt: focusSessions.endedAt })
    .from(focusSessions)
    .where(eq(focusSessions.userId, c.get('userId')!))
    .orderBy(focusSessions.endedAt)
    .limit(5000)
  return c.json({ sessions: rows.map((r) => ({ id: r.id, minutes: r.minutes, endedAt: r.endedAt.toISOString() })) })
})

// Accepts a batch from the device outbox. Each session must be a whole number of minutes from 1 to 60,
// not in the future or older than two weeks, and must not overlap another of this trainer's sessions.
// (See sessionRules.ts for what that does and doesn't prove.) A session sent twice is stored once.
// Returns the ids the client can drop from its outbox (accepted, duplicate, or permanently rejected).
sessions.post('/', async (c) => {
  const userId = c.get('userId')!
  const body = await c.req.json<{ sessions?: SessionInput[] }>().catch(() => null)
  if (!body || !Array.isArray(body.sessions)) return c.json({ error: 'bad_request' }, 400)
  const now = Date.now()
  const done: string[] = []
  const rejected: { id: string; reason: Rejection }[] = []

  const sorted = [...body.sessions].slice(0, 100).sort((a, b) => Date.parse(String(a?.endedAt)) - Date.parse(String(b?.endedAt)))
  for (const s of sorted) {
    const id = typeof s?.id === 'string' ? s.id : ''
    const reason = checkSession(s ?? {}, now)
    if (reason) {
      if (id) done.push(id)
      rejected.push({ id, reason })
      continue
    }
    const ended = Date.parse(s.endedAt as string)
    const minutes = s.minutes as number

    const near = await db
      .select({ id: focusSessions.id, endedAt: focusSessions.endedAt, minutes: focusSessions.minutes })
      .from(focusSessions)
      .where(
        and(
          eq(focusSessions.userId, userId),
          gte(focusSessions.endedAt, new Date(ended - OVERLAP_WINDOW_MS)),
          lte(focusSessions.endedAt, new Date(ended + OVERLAP_WINDOW_MS)),
        ),
      )
    const duplicate = near.some((n) => n.id === id)
    const clash = !duplicate && near.some((n) => overlaps({ endedAt: ended, minutes }, { endedAt: n.endedAt.getTime(), minutes: n.minutes }))
    if (clash) rejected.push({ id, reason: 'overlap' })
    else if (!duplicate) await db.insert(focusSessions).values({ id, userId, minutes, endedAt: new Date(ended) }).onConflictDoNothing()
    done.push(id)
  }
  return c.json({ done, rejected })
})

export default sessions
