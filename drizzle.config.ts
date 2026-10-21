import { defineConfig } from 'drizzle-kit'

// Migrations use the direct (unpooled) connection, as Neon recommends for DDL.
export default defineConfig({
  schema: './server/src/db/schema.ts',
  out: './server/drizzle',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL! },
})
