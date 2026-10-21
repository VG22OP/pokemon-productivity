import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Managed Better Auth: email + password sign-in, users stored in Postgres.
  auth: true,
  // The app's backend: a Hono API (Drizzle on node-postgres) that verifies Neon Auth JWTs.
  functions: {
    api: {
      name: "PokeFocus API",
      source: "server/src/index.ts",
      // Signs QR friend invites. Lives in the gitignored .env.local; deploy with `neon deploy --env .env.local`.
      env: { INVITE_SECRET: process.env.INVITE_SECRET! },
    },
  },
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
