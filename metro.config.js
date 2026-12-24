// Metro config: the dev server also proxies Neon Auth on the web origin (/neon-auth/*).
// Why: the login cookie lives on the Neon Auth host, and a browser refuses to keep a cookie from another
// site, so a reload would sign you out. Through this proxy the cookie belongs to the page's own origin.
// The same rewrite must exist wherever the web build is hosted: hosting/functions/neon-auth (see hosting/README.md).
const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

// Neon Auth, through the hosted site: some networks refuse to look up Neon's own address (src/config.js)
const AUTH_HOST = 'https://pokefocus-85g.pages.dev/neon-auth'
const PREFIX = '/neon-auth'
const TRUSTED_ORIGIN = 'https://app.pokefocus.local' // the origin the native app sends (src/config.js)
// Neon Auth's cookies are made for a cross-site HTTPS page: `__Secure-`/`__Host-` names, `Secure`, `SameSite=None`,
// and possibly `Partitioned`. A browser on http://localhost refuses all of those (a `__Secure-` name or a
// `Partitioned` cookie without `Secure` is dropped outright), so each cookie is rebuilt as a plain first-party one:
//  - the name prefix is encoded in the name (`__Secure-x` <-> `secure__x`), so mapping back needs no memory and
//    still works after Metro restarts;
//  - only the lifetime and HttpOnly are kept; Path is `/` and SameSite is Lax.
const PREFIXES = [
  ['__Secure-', 'secure__'],
  ['__Host-', 'host__'],
]
const KEPT_ATTRS = /^(expires|max-age|httponly)\b/i

const renameCookie = (name, from, to) => {
  for (const pair of PREFIXES) if (name.startsWith(pair[from])) return pair[to] + name.slice(pair[from].length)
  return name
}

const toBrowserCookie = (line) => {
  const [pair, ...attrs] = line.split(';').map((p) => p.trim())
  const eq = pair.indexOf('=')
  return [renameCookie(pair.slice(0, eq), 0, 1) + pair.slice(eq), ...attrs.filter((a) => KEPT_ATTRS.test(a)), 'Path=/', 'SameSite=Lax'].join('; ')
}

const toServerCookie = (header) =>
  header
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const eq = p.indexOf('=')
      return eq < 0 ? p : renameCookie(p.slice(0, eq), 1, 0) + p.slice(eq)
    })
    .join('; ')

async function proxyAuth(req, res) {
  const headers = { origin: TRUSTED_ORIGIN, 'content-type': req.headers['content-type'] ?? 'application/json' }
  if (req.headers.cookie) headers.cookie = toServerCookie(req.headers.cookie)
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const body = chunks.length && req.method !== 'GET' && req.method !== 'HEAD' ? Buffer.concat(chunks) : undefined
  try {
    const upstream = await fetch(AUTH_HOST + req.url.slice(PREFIX.length), { method: req.method, headers, body, redirect: 'manual' })
    res.statusCode = upstream.status
    res.setHeader('content-type', upstream.headers.get('content-type') ?? 'application/json')
    const cookies = upstream.headers.getSetCookie?.() ?? []
    if (cookies.length) res.setHeader('set-cookie', cookies.map(toBrowserCookie))
    res.end(Buffer.from(await upstream.arrayBuffer()))
  } catch (error) {
    console.warn('[neon-auth proxy]', error)
    res.statusCode = 502
    res.end(JSON.stringify({ code: 'PROXY_ERROR', message: 'Auth proxy could not reach Neon Auth.' }))
  }
}

const config = getDefaultConfig(__dirname)
// desktop/ is the desktop app's Tauri shell (Rust build output, and the web export it serves in desktop/web):
// never part of the app bundle, and never watched
const blocked = config.resolver.blockList
const desktopDir = new RegExp(`^${path.join(__dirname, 'desktop').replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')}[\\\\/].*`)
config.resolver.blockList = [...(Array.isArray(blocked) ? blocked : blocked ? [blocked] : []), desktopDir]
config.server = {
  ...config.server,
  enhanceMiddleware: (middleware) => (req, res, next) => (req.url?.startsWith(PREFIX + '/') ? proxyAuth(req, res) : middleware(req, res, next)),
}
module.exports = config
