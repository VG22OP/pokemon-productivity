import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { attachDatabasePool } from '@neon/functions'

// One pool per isolate, shared by every route (Neon recommends a small max).
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 })
attachDatabasePool(pool)

export const db = drizzle(pool)
