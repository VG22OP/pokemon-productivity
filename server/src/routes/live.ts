import { Hono } from 'hono'
import { eq, sql } from 'drizzle-orm'
import { db } from '../db/client'
import { gameSaves, liveSessions } from '../db/schema'
import { requireUser, type AuthVars } from '../auth'
import { isDeviceId, parseLiveState } from '../liveRules'

// The live timer shared by a trainer's devices. Every response carries the server clock (`now`), so devices with
// wrong clocks still agree on when a session ends.
//
// Writes are last-writer-wins: a write is always a trainer's own button press (start, pause, reset, switch) or the
// owning device finishing its session, and the latest press is what the trainer meant. `seq` orders the writes.
const live = new Hono<{ Variables: AuthVars }>()
live.use('*', requireUser)

const view = (row: typeof liveSessions.$inferSelect) => ({ state: row.state, deviceId: row.deviceId, seq: row.seq, updatedAt: row.updatedAt })

// GET /live?since=<seq> — the live timer; when it is still at `since`, only the clock (unchanged: true).
// Every reply also carries the cloud save's revision (`saveRev`, null with no save), so a device that stays open
// notices progress, settings or tasks changed on another device within one check and fetches them, instead of
// only when it next comes to the foreground.
live.get('/', async (c) => {
  const userId = c.get('userId')!
  const since = Number(c.req.query('since'))
  const [[row], [save]] = await Promise.all([
    db.select().from(liveSessions).where(eq(liveSessions.userId, userId)).limit(1),
    db.select({ rev: gameSaves.rev }).from(gameSaves).where(eq(gameSaves.userId, userId)).limit(1),
  ])
  const now = Date.now()
  const saveRev = save?.rev ?? null
  if (row && Number.isInteger(since) && row.seq === since) return c.json({ unchanged: true, now, saveRev })
  return c.json({ live: row ? view(row) : null, now, saveRev })
})

// PUT { state, deviceId } — this device acted on the timer. Returns the new seq.
live.put('/', async (c) => {
  const body = await c.req.json<{ state?: unknown; deviceId?: unknown }>().catch(() => null)
  const state = parseLiveState(body?.state)
  if (!state || !isDeviceId(body?.deviceId)) return c.json({ error: 'bad_request', message: 'That timer state isn’t valid.' }, 400)
  const userId = c.get('userId')!
  const [row] = await db
    .insert(liveSessions)
    .values({ userId, state, deviceId: body!.deviceId as string })
    .onConflictDoUpdate({
      target: liveSessions.userId,
      set: { state, deviceId: body!.deviceId as string, seq: sql`${liveSessions.seq} + 1`, updatedAt: new Date() },
    })
    .returning()
  return c.json({ seq: row.seq, now: Date.now() })
})

export default live
