import { sql } from 'drizzle-orm'
import { check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

// One row per trainer. user_id is the Neon Auth (Better Auth) user id from the JWT `sub`.
// Usernames are unique case-insensitively; the stored value keeps the trainer's casing.
export const profiles = pgTable(
  'profiles',
  {
    userId: text('user_id').primaryKey(),
    username: text('username').notNull(),
    partnerSpecies: integer('partner_species'),
    partnerName: text('partner_name'),
    partnerLevel: integer('partner_level'),
    // the species the trainer chose as their picture (null: show the partner). Additive column; old rows keep null.
    avatarSpecies: integer('avatar_species'),
    // while a focus session runs: when it ends. Friends see "Training" until then (null: not training).
    trainingUntil: timestamp('training_until', { withTimezone: true }),
    // the avatar frame the trainer has equipped, as a frame id (null: the classic frame). Additive column; old rows keep null.
    frame: text('frame'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('profiles_username_lower_idx').on(sql`lower(${t.username})`)],
)

// Completed focus sessions. The id is generated on the device so uploads are idempotent.
export const focusSessions = pgTable(
  'focus_sessions',
  {
    id: uuid('id').primaryKey(),
    userId: text('user_id').notNull(),
    minutes: integer('minutes').notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('focus_sessions_user_ended_idx').on(t.userId, t.endedAt), index('focus_sessions_ended_idx').on(t.endedAt)],
)

// Cloud save: the trainer's whole game state (partner, Pokédex, tasks, streak, history…) as JSON.
// `rev` increments on every write so a stale device can't silently overwrite newer progress.
export const gameSaves = pgTable('game_saves', {
  userId: text('user_id').primaryKey(),
  data: jsonb('data').notNull(),
  rev: integer('rev').notNull().default(1),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

// A friend request (pending) or friendship (accepted) between two trainers.
// One row per pair, whichever direction it was sent: enforced by the least/greatest unique index.
export const friendships = pgTable(
  'friendships',
  {
    requesterId: text('requester_id').notNull(),
    addresseeId: text('addressee_id').notNull(),
    status: text('status').notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.requesterId, t.addresseeId] }),
    uniqueIndex('friendships_pair_idx').on(sql`least(${t.requesterId}, ${t.addresseeId})`, sql`greatest(${t.requesterId}, ${t.addresseeId})`),
    index('friendships_addressee_idx').on(t.addresseeId),
    check('friendships_status_check', sql`${t.status} in ('pending', 'accepted')`),
    check('friendships_not_self_check', sql`${t.requesterId} <> ${t.addresseeId}`),
  ],
)

// The trainer's timer as it is right now, shared by all their devices (phone, web). One row per trainer.
// `state` is the timer record (mode, running, endsAt, left, total, startedAt, cycle, parked) with times in server
// milliseconds; it is checked by liveRules.ts before it is stored. `deviceId` is the device whose action wrote it,
// which owns the session (it alone awards the EXP when it ends). `seq` grows by one on every write, so a device can
// ask "anything newer than what I have?" cheaply.
export const liveSessions = pgTable('live_sessions', {
  userId: text('user_id').primaryKey(),
  state: jsonb('state').notNull(),
  deviceId: text('device_id').notNull(),
  seq: integer('seq').notNull().default(1),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})
