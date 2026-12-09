import { Hono } from 'hono'
import { and, asc, count, desc, eq, gt, gte, inArray, lt, or, sql } from 'drizzle-orm'
import { db } from '../db/client'
import { focusSessions, profiles } from '../db/schema'
import { optionalUser, type AuthVars } from '../auth'
import { weekBounds } from '../week'
import { friendIds } from './friends'

const PAGE = 20
const MAX_PAGE = 50

const leaderboard = new Hono<{ Variables: AuthVars }>()

// GET /leaderboard?scope=global|friends&offset=0&limit=20 — focus minutes this week (Mon 00:00 UTC).
// Every trainer in scope is ranked (0 minutes included); ordering and paging happen in Postgres.
//   global: public. friends: you + your friends (signed-in only).
// `me` is always the caller's own row with their exact rank, wherever it falls.
leaderboard.get('/', optionalUser, async (c) => {
  const { start, end } = weekBounds()
  const userId = c.get('userId')
  const scope = c.req.query('scope') === 'friends' ? 'friends' : 'global'
  if (scope === 'friends' && !userId) return c.json({ error: 'unauthorized' }, 401)
  const offset = Math.max(0, Number.parseInt(c.req.query('offset') ?? '0', 10) || 0)
  const limit = Math.min(MAX_PAGE, Math.max(1, Number.parseInt(c.req.query('limit') ?? `${PAGE}`, 10) || PAGE))

  const thisWeek = and(eq(focusSessions.userId, profiles.userId), gte(focusSessions.endedAt, start), lt(focusSessions.endedAt, end))
  const inScope = scope === 'friends' ? inArray(profiles.userId, [userId!, ...(await friendIds(userId!))]) : undefined

  // one row per trainer in scope with this week's minutes
  const board = db
    .select({
      userId: profiles.userId,
      username: profiles.username,
      partnerSpecies: profiles.partnerSpecies,
      avatarSpecies: profiles.avatarSpecies,
      frame: profiles.frame,
      partnerName: profiles.partnerName,
      partnerLevel: profiles.partnerLevel,
      minutes: sql<number>`coalesce(sum(${focusSessions.minutes}), 0)::int`.as('minutes'),
    })
    .from(profiles)
    .leftJoin(focusSessions, thisWeek)
    .where(inScope)
    .groupBy(profiles.userId)
    .as('board')

  const [rows, [{ total }], [mine]] = await Promise.all([
    db.select().from(board).orderBy(desc(board.minutes), asc(board.username)).limit(limit).offset(offset),
    db.select({ total: count() }).from(board),
    userId ? db.select().from(board).where(eq(board.userId, userId)) : Promise.resolve([]),
  ])

  // your rank = trainers ahead of you (more minutes, or the same minutes and an earlier name) + 1
  let me = null
  if (mine) {
    const [{ ahead }] = await db
      .select({ ahead: count() })
      .from(board)
      .where(or(gt(board.minutes, mine.minutes), and(eq(board.minutes, mine.minutes), lt(board.username, mine.username))))
    const { userId: _id, ...row } = mine
    me = { ...row, rank: ahead + 1 }
  }

  const next = offset + rows.length
  const page = rows.map(({ userId: id, ...r }, i) => ({ ...r, rank: offset + i + 1, isMe: id === userId }))
  return c.json({
    scope,
    weekStart: start.toISOString(),
    weekEnd: end.toISOString(),
    trainers: total,
    offset,
    rows: page,
    top: page, // older app builds read `top`; keep until they're replaced
    nextOffset: next < total ? next : null,
    me,
  })
})

export default leaderboard
