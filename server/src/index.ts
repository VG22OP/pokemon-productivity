import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { sql } from 'drizzle-orm'
import { db } from './db/client'
import { me, usernames } from './routes/me'
import sessions from './routes/sessions'
import leaderboard from './routes/leaderboard'
import friends from './routes/friends'
import save from './routes/save'
import live from './routes/live'

// PokeFocus API (Neon Function). Every write is scoped to the verified JWT `sub`;
// a client-supplied user id is never trusted, and other trainers are addressed by username.
const app = new Hono()
app.use('*', cors())

app.get('/health', async (c) => {
  await db.execute(sql`select 1`)
  return c.json({ ok: true })
})

app.route('/usernames', usernames)
app.route('/me', me)
app.route('/sessions', sessions)
app.route('/leaderboard', leaderboard)
app.route('/friends', friends)
app.route('/save', save)
app.route('/live', live)

app.onError((error, c) => {
  console.error('[api]', error)
  return c.json({ error: 'server_error', message: 'Something went wrong. Please try again.' }, 500)
})

export default app
