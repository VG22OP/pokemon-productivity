import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRoutes } from '../src/logic/routes.js'

const load = async (path) => import(`data:text/javascript;base64,${(await readFile(new URL(path, import.meta.url))).toString('base64')}`)
const api = await load('../hosting/functions/api/[[path]].js')
const auth = await load('../hosting/functions/neon-auth/[[path]].js')

// run a forwarder against a stand-in for Neon, and return what it sent there
async function forward(fn, request, reply = () => new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } })) {
  const real = globalThis.fetch
  const sent = []
  globalThis.fetch = async (url, init) => {
    sent.push({ url, ...init })
    return reply()
  }
  try {
    return { response: await fn.onRequest({ request }), sent }
  } finally {
    globalThis.fetch = real
  }
}

test('routes: a blocked address is skipped, and the one that works is used first from then on', async () => {
  const via = createRoutes(['direct', 'site'])
  const tried = []
  const send = (down) => async (base) => {
    tried.push(base)
    if (base === down) throw new Error('no such host')
    return base
  }
  assert.equal(await via(send('direct')), 'site')
  assert.equal(await via(send('direct')), 'site')
  assert.deepEqual(tried, ['direct', 'site', 'site'])
  assert.equal(await via(send('site')), 'direct', 'and back again when the network changes')
})

test('routes: offline tries every address once, then fails', async () => {
  let tries = 0
  await assert.rejects(createRoutes(['a', 'b'])(async () => { tries++; throw new Error('offline') }), /offline/)
  assert.equal(tries, 2)
})

test('api forwarder: passes the path, query, token and body, and never cookies', async () => {
  const request = new Request('https://site.test/api/leaderboard?scope=friends&limit=20', {
    method: 'POST', body: '{"a":1}', headers: { authorization: 'Bearer t', 'content-type': 'application/json', cookie: 'session=secret' },
  })
  const { response, sent } = await forward(api, request)
  assert.match(sent[0].url, /\.neon\.tech\/leaderboard\?scope=friends&limit=20$/)
  assert.equal(sent[0].method, 'POST')
  assert.equal(new TextDecoder().decode(sent[0].body), '{"a":1}')
  assert.equal(sent[0].headers.get('authorization'), 'Bearer t')
  assert.equal(sent[0].headers.get('cookie'), null)
  assert.equal(response.headers.get('access-control-allow-origin'), '*')
})

test('api forwarder: keeps the API’s own errors, and says 502 when it can’t reach it', async () => {
  const request = () => new Request('https://site.test/api/friends')
  assert.equal((await forward(api, request(), () => new Response('{}', { status: 401 }))).response.status, 401)
  const error = console.error
  console.error = () => {}
  try {
    assert.equal((await forward(api, request(), () => { throw new Error('down') })).response.status, 502)
  } finally {
    console.error = error
  }
})

test('api forwarder: answers a browser’s preflight itself', async () => {
  const { response, sent } = await forward(api, new Request('https://site.test/api/me', { method: 'OPTIONS' }))
  assert.equal(response.status, 204)
  assert.match(response.headers.get('access-control-allow-headers'), /Authorization/)
  assert.equal(sent.length, 0)
})

test('sign-in proxy: PokeFocus’s own pages and apps only', async () => {
  // a plain object, because Request drops the headers only a browser may set
  const status = async (headers) => {
    const request = { url: 'https://site.test/neon-auth/neondb/auth/token', method: 'GET', headers: new Headers(headers) }
    return (await forward(auth, request)).response.status
  }
  assert.equal(await status({ 'sec-fetch-site': 'same-origin' }), 200, 'the web app')
  assert.equal(await status({ origin: 'https://app.pokefocus.local' }), 200, 'the phone and desktop apps')
  assert.equal(await status({ origin: 'https://evil.test' }), 403)
  assert.equal(await status({ 'sec-fetch-site': 'cross-site' }), 403)
  assert.equal(await status({ 'sec-fetch-site': 'cross-site', origin: 'https://app.pokefocus.local' }), 403, 'a browser page is never the app')
})

test('every client forwards through PokeFocus’s own site', async () => {
  // pokefocus.pages.dev, without the suffix, belongs to someone else: sign-ins and tokens must never go there
  for (const file of ['src/config.js', 'metro.config.js', 'desktop/src-tauri/src/server.rs']) {
    const hosts = (await readFile(new URL(`../${file}`, import.meta.url), 'utf8')).match(/[\w-]+\.pages\.dev/g)
    assert.ok(hosts?.length, file)
    for (const host of hosts) assert.equal(host, 'pokefocus-85g.pages.dev', file)
  }
})
