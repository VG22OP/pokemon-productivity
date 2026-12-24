// Cloudflare Pages Function: forwards /neon-auth/* to Neon Auth on the web app's own origin.
// Why: the login cookie lives on the Neon Auth host, and browsers drop cookies from another site, so a reload
// would sign you out. Through this proxy the cookie belongs to the page's own origin (first-party).
// The phone and desktop apps sign in through it too: some networks refuse to look up Neon's own addresses.
// It is the hosted twin of the dev proxy in metro.config.js and the desktop shell's (desktop/src-tauri/src/server.rs).
// Unlike the dev proxy, the site is HTTPS, so Neon Auth's `__Secure-`/`__Host-` cookie names are kept as they are.

const AUTH_HOST = 'https://ep-long-butterfly-b5pnws18.neonauth.c-7.us-east-2.aws.neon.tech'
const PREFIX = '/neon-auth'
// The origin Neon Auth trusts for this app (src/config.js), so no per-domain registration is needed.
const TRUSTED_ORIGIN = 'https://app.pokefocus.local'
// From Neon Auth's Set-Cookie only the lifetime and HttpOnly are kept: Domain would name the Neon host and
// SameSite=None/Partitioned are for cross-site use, which this same-origin cookie no longer is.
const KEPT_ATTRS = /^(expires|max-age|httponly)\b/i

const toFirstPartyCookie = (line) => {
  const [pair, ...attrs] = line.split(';').map((part) => part.trim())
  return [pair, ...attrs.filter((attr) => KEPT_ATTRS.test(attr)), 'Path=/', 'Secure', 'SameSite=Lax'].join('; ')
}

// Only PokeFocus may use the proxy: it signs requests as the trusted app, so a page on another site must not be able
// to drive it with the visitor's cookie. That is this site's own pages, and the phone and desktop apps, which are not
// browsers: they send the trusted origin and no Sec-Fetch-Site, a pair no browser sends.
const fromPokeFocus = (request, url) => {
  const site = request.headers.get('sec-fetch-site')
  const origin = request.headers.get('origin')
  if (site) return site === 'same-origin' && (!origin || origin === url.origin)
  return !origin || origin === url.origin || origin === TRUSTED_ORIGIN
}

const jsonError = (status, code, message) =>
  new Response(JSON.stringify({ code, message }), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })

export async function onRequest({ request }) {
  const url = new URL(request.url)
  if (!fromPokeFocus(request, url)) return jsonError(403, 'FORBIDDEN_ORIGIN', 'Sign-in is only available from PokeFocus itself.')

  const headers = new Headers({
    origin: TRUSTED_ORIGIN,
    'content-type': request.headers.get('content-type') ?? 'application/json',
  })
  const cookie = request.headers.get('cookie')
  if (cookie) headers.set('cookie', cookie)
  // Neon Auth rate-limits by client IP; without this every visitor would share Cloudflare's.
  const clientIp = request.headers.get('cf-connecting-ip')
  if (clientIp) headers.set('x-forwarded-for', clientIp)

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  let upstream
  try {
    upstream = await fetch(AUTH_HOST + url.pathname.slice(PREFIX.length) + url.search, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: 'manual',
    })
  } catch (error) {
    console.error('[neon-auth proxy]', error)
    return jsonError(502, 'PROXY_ERROR', 'Auth proxy could not reach Neon Auth.')
  }

  const out = new Headers({
    'content-type': upstream.headers.get('content-type') ?? 'application/json',
    'cache-control': 'no-store',
  })
  for (const line of upstream.headers.getSetCookie()) out.append('set-cookie', toFirstPartyCookie(line))
  return new Response(upstream.body, { status: upstream.status, headers: out })
}
