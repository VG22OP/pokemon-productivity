// Cloudflare Pages Function: forwards /api/* to the PokeFocus API (the Neon Function in server/).
// Why: some mobile and home networks refuse to look up *.aws.neon.tech, so the API's own address can't be reached
// there, while this site's can. The app uses the direct address first and this one when that fails (src/logic/routes.js).
// It adds no access of its own: the API checks the bearer token on every request, and cookies are never passed on.

const API_HOST = 'https://br-lively-cloud-b5kwt5g7-api.compute.c-7.us-east-2.aws.neon.tech'
const PREFIX = '/api'
// The desktop app and the dev server are other origins. Same rule as the API itself (server/src/index.ts): any origin,
// no credentials, because a request is only ever authorised by its token.
const CORS = { 'access-control-allow-origin': '*' }
const PREFLIGHT = {
  ...CORS,
  'access-control-allow-methods': 'GET, POST, PUT, DELETE',
  'access-control-allow-headers': 'Authorization, Content-Type',
  'access-control-max-age': '86400',
}

export async function onRequest({ request }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: PREFLIGHT })

  const url = new URL(request.url)
  const headers = new Headers()
  for (const name of ['authorization', 'content-type']) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  let upstream
  try {
    upstream = await fetch(API_HOST + url.pathname.slice(PREFIX.length) + url.search, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: 'manual',
    })
  } catch (error) {
    console.error('[api proxy]', error)
    return new Response(JSON.stringify({ error: 'proxy_error', message: 'Can’t reach the server. Please try again.' }), {
      status: 502,
      headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' },
    })
  }
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { ...CORS, 'content-type': upstream.headers.get('content-type') ?? 'application/json', 'cache-control': 'no-store' },
  })
}
