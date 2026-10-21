// Public endpoints for the production Neon branch (no secrets: the app authenticates with
// Neon Auth and the API verifies every request). Values come from the `neon deploy` output
// (NEON_AUTH_BASE_URL, NEON_FUNCTION_API_BASE_URL in .env.local).
export const AUTH_URL = 'https://ep-long-butterfly-b5pnws18.neonauth.c-7.us-east-2.aws.neon.tech/neondb/auth'
export const API_URL = 'https://br-lively-cloud-b5kwt5g7-api.compute.c-7.us-east-2.aws.neon.tech'

// Neon Auth checks the Origin header (CSRF). Native apps send this trusted origin,
// registered with: neon neon-auth domain add https://app.pokefocus.local
export const APP_ORIGIN = 'https://app.pokefocus.local'