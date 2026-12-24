// Public endpoints for the production Neon branch (no secrets: the app authenticates with
// Neon Auth and the API verifies every request). Values come from the `neon deploy` output
// (NEON_AUTH_BASE_URL, NEON_FUNCTION_API_BASE_URL in .env.local).
// The web app's own site (hosting/). It also forwards to Neon Auth and the API, because some networks (Jio's DNS)
// refuse to look up Neon's *.aws.neon.tech addresses.
const SITE_URL = 'https://pokefocus-85g.pages.dev'
// Sign-in always goes through the site, whatever the network: its cookie belongs to the address that set it, so
// switching between addresses would sign the trainer out.
const NATIVE_AUTH_URL = `${SITE_URL}/neon-auth/neondb/auth`
// On the web the page talks to its own origin, which forwards to Neon Auth (metro.config.js in development; the
// hosted site's Pages Function, hosting/functions; the desktop app's own server, desktop/src-tauri/src/server.rs),
// so the login cookie is first-party and survives a
// reload. The proxy sets the trusted Origin itself.
export const AUTH_URL = typeof document !== 'undefined' ? `${window.location.origin}/neon-auth/neondb/auth` : NATIVE_AUTH_URL
// The desktop pet (desktop/: the Tauri app) opens the web app with ?mode=pet: only the partner is drawn, on a
// transparent page, while sign-in, cloud save and the live timer work exactly as in the app (App.js, src/pet).
const query = typeof window !== 'undefined' && typeof window.location?.search === 'string' ? new URLSearchParams(window.location.search) : null
export const PET_MODE = query?.get('mode') === 'pet'
// ?arrive=1: the pet's window was opened because it was just taken out of its Poké Ball (services/petPresence.js)
export const PET_ARRIVING = PET_MODE && query?.get('arrive') === '1'
// ?bx=&by=: where the Poké Ball it was taken out with is, in this window's px (the shell works it out), or null
const ballCoord = (key) => (query?.has(key) ? Number(query.get(key)) : NaN)
export const PET_BALL = PET_ARRIVING && Number.isFinite(ballCoord('bx')) && Number.isFinite(ballCoord('by')) ? { x: ballCoord('bx'), y: ballCoord('by') } : null
// The app opened by the desktop shell (?shell=desktop): the pet walks on the desktop, so not inside the window too.
export const IN_DESKTOP_SHELL = query?.get('shell') === 'desktop'

// The API's addresses, tried in this order (logic/routes.js): its own, then through the site.
export const API_URLS = ['https://br-lively-cloud-b5kwt5g7-api.compute.c-7.us-east-2.aws.neon.tech', `${SITE_URL}/api`]

// Neon Auth checks the Origin header (CSRF). Native apps send this trusted origin,
// registered with: neon neon-auth domain add https://app.pokefocus.local
export const APP_ORIGIN = 'https://app.pokefocus.local'