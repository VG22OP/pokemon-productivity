import { Hono } from 'hono'
import { eq, sql } from 'drizzle-orm'
import { db } from '../db/client'
import { profiles } from '../db/schema'
import { requireUser, type AuthVars } from '../auth'
import { parseTrainingUntil } from '../presenceRules'
import { parseFrame } from '../profileRules'

export const USERNAME = /^[a-zA-Z0-9_]{3,16}$/

export const usernames = new Hono()

// Public availability check for the sign-up screen.
usernames.get('/:name', async (c) => {
  const name = c.req.param('name')
  if (!USERNAME.test(name)) return c.json({ available: false, reason: 'invalid' })
  const taken = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(sql`lower(${profiles.username}) = lower(${name})`)
    .limit(1)
  return c.json({ available: taken.length === 0 })
})

export const me = new Hono<{ Variables: AuthVars }>()
me.use('*', requireUser)

me.get('/', async (c) => {
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, c.get('userId')!)).limit(1)
  return c.json({ profile: profile ?? null })
})

// Create or update the caller's profile. Username is required the first time.
me.put('/', async (c) => {
  const userId = c.get('userId')!
  const body = await c.req.json<{
    username?: string
    partnerSpecies?: number
    partnerName?: string
    partnerLevel?: number
    avatarSpecies?: number | null
    frame?: string | null
  }>()
  const partner = {
    partnerSpecies: Number.isInteger(body.partnerSpecies) ? body.partnerSpecies : undefined,
    partnerName: typeof body.partnerName === 'string' ? body.partnerName.slice(0, 32) : undefined,
    partnerLevel: Number.isInteger(body.partnerLevel) ? Math.min(100, Math.max(1, body.partnerLevel!)) : undefined,
    // undefined: leave as is · null: back to the partner · a species id (a Pokédex number or a Mega form id)
    avatarSpecies:
      body.avatarSpecies === null ? null : Number.isInteger(body.avatarSpecies) && body.avatarSpecies! > 0 && body.avatarSpecies! < 20000 ? body.avatarSpecies : undefined,
    // undefined: leave as is · null: back to the classic frame · a frame id. See profileRules.ts.
    frame: parseFrame(body.frame),
  }
  if (body.username !== undefined && !USERNAME.test(body.username)) {
    return c.json({ error: 'invalid_username', message: 'Use 3–16 letters, numbers or underscores.' }, 400)
  }

  const [existing] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1)
  if (!existing && !body.username) return c.json({ error: 'username_required' }, 400)

  try {
    const [row] = existing
      ? await db
          .update(profiles)
          .set({ ...(body.username ? { username: body.username } : {}), ...partner, updatedAt: new Date() })
          .where(eq(profiles.userId, userId))
          .returning()
      : await db.insert(profiles).values({ userId, username: body.username!, ...partner }).returning()
    return c.json({ profile: row })
  } catch (error) {
    if ((error as { code?: string }).code === '23505') {
      return c.json({ error: 'username_taken', message: 'That username is taken.' }, 409)
    }
    throw error
  }
})

// PUT { until } — the end time of the focus session running now, or null when none is. See presenceRules.ts.
me.put('/training', async (c) => {
  const body = await c.req.json<{ until?: unknown }>().catch(() => null)
  const parsed = parseTrainingUntil(body?.until ?? null, Date.now())
  if (!parsed.ok) return c.json({ error: 'bad_request', message: 'That session time isn’t valid.' }, 400)
  await db.update(profiles).set({ trainingUntil: parsed.until }).where(eq(profiles.userId, c.get('userId')!))
  return c.json({ ok: true })
})
