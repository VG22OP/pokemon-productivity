import { Hono } from 'hono'
import { and, eq, gte, lt } from 'drizzle-orm'
import { db } from '../db/client'
import { focusSessions } from '../db/schema'
import { requireUser, type AuthVars } from '../auth'

const SESSION_MINUTES = 25
const MIN_GAP_MS = 24 * 60 * 1000 // two 25-min sessions can't end closer than this
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000 // offline uploads accepted for two weeks

const sessions = new Hono<{ Variables: AuthVars }>()
sessions.use('*', requireUser)

// Accepts a batch from the device outbox. Each session must be a full 25-minute focus,
// must not be in the future or older than two weeks, and must not overlap another one.
// Returns the ids the client can drop from its outbox (accepted or permanently rejected).
sessions.post('/', async (c) => {
  const userId = c.get('userId')!
  const { sessions: batch } = await c.req.json<{ sessions: { id: string; endedAt: string; minutes: number }[] }>()
  if (!Array.isArray(batch)) return c.json({ error: 'bad_request' }, 400)
  const now = Date.now()
  const done: string[] = []

  const sorted = [...batch].slice(0, 100).sort((a, b) => Date.parse(a.endedAt) - Date.parse(b.endedAt))
  for (const s of sorted) {
    const ended = Date.parse(s.endedAt)
    const valid =
      typeof s.id === 'string' &&
      /^[0-9a-f-]{36}$/i.test(s.id) &&
      s.minutes === SESSION_MINUTES &&
      Number.isFinite(ended) &&
      ended <= now + 2 * 60 * 1000 &&
      ended >= now - MAX_AGE_MS
    if (!valid) {
      done.push(s.id)
      continue
    }
    const near = await db
      .select({ id: focusSessions.id })
      .from(focusSessions)
      .where(and(eq(focusSessions.userId, userId), gte(focusSessions.endedAt, new Date(ended - MIN_GAP_MS)), lt(focusSessions.endedAt, new Date(ended + MIN_GAP_MS))))
      .limit(1)
    if (near.length === 0 || near[0].id === s.id) {
      await db.insert(focusSessions).values({ id: s.id, userId, minutes: s.minutes, endedAt: new Date(ended) }).onConflictDoNothing()
    }
    done.push(s.id)
  }
  return c.json({ done })
})

export default sessions
