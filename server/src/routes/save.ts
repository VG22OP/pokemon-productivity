import { Hono } from 'hono'
import { and, eq, sql } from 'drizzle-orm'
import { db } from '../db/client'
import { gameSaves } from '../db/schema'
import { requireUser, type AuthVars } from '../auth'
import { mergeSave, type SaveData } from '../saveRules'

// Cloud save, one row per trainer, only ever read or written by its owner.
const MAX_BYTES = 600_000

const save = new Hono<{ Variables: AuthVars }>()
save.use('*', requireUser)

save.get('/', async (c) => {
  const [row] = await db.select().from(gameSaves).where(eq(gameSaves.userId, c.get('userId')!)).limit(1)
  return c.json({ save: row ? { data: row.data, rev: row.rev, updatedAt: row.updatedAt } : null })
})

// PUT { data, baseRev } — baseRev is the revision the device last synced (null for a first save).
// If the server moved on since then, nothing is written: 409 returns the newer save to reconcile.
save.put('/', async (c) => {
  const userId = c.get('userId')!
  const raw = await c.req.text()
  if (raw.length > MAX_BYTES) return c.json({ error: 'too_large', message: 'Save is too large.' }, 413)
  let body: { data?: unknown; baseRev?: number | null; confirmReset?: boolean }
  try {
    body = JSON.parse(raw)
  } catch {
    return c.json({ error: 'bad_request' }, 400)
  }
  if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data)) return c.json({ error: 'bad_request' }, 400)
  const incoming = body.data as SaveData
  const baseRev = typeof body.baseRev === 'number' ? body.baseRev : null

  const [current] = await db.select().from(gameSaves).where(eq(gameSaves.userId, userId)).limit(1)
  const conflict = () => c.json({ error: 'conflict', save: { data: current.data, rev: current.rev, updatedAt: current.updatedAt } }, 409)

  if (!current) {
    if (baseRev !== null) return c.json({ error: 'conflict', save: null }, 409)
    const [row] = await db.insert(gameSaves).values({ userId, data: incoming }).onConflictDoNothing().returning()
    if (!row) return c.json({ error: 'conflict', save: null }, 409) // raced with another device's first save
    return c.json({ rev: row.rev, updatedAt: row.updatedAt })
  }
  if (baseRev !== current.rev) return conflict()

  // never let a blank save replace a played one by accident; keep fields an older app doesn't send
  const merged = mergeSave(current.data as SaveData, incoming, body.confirmReset === true)
  if (!merged.ok) {
    return c.json({ error: merged.error, message: 'Refused: that save has no partner.', save: { data: current.data, rev: current.rev, updatedAt: current.updatedAt } }, 409)
  }

  // compare-and-swap on rev, so two devices writing at once can't both win
  const [row] = await db
    .update(gameSaves)
    .set({ data: merged.data, rev: sql`${gameSaves.rev} + 1`, updatedAt: new Date() })
    .where(and(eq(gameSaves.userId, userId), eq(gameSaves.rev, baseRev)))
    .returning()
  if (!row) {
    const [latest] = await db.select().from(gameSaves).where(eq(gameSaves.userId, userId)).limit(1)
    return c.json({ error: 'conflict', save: { data: latest.data, rev: latest.rev, updatedAt: latest.updatedAt } }, 409)
  }
  return c.json({ rev: row.rev, updatedAt: row.updatedAt })
})

export default save
