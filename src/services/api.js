import { API_URLS } from '../config'
import { createRoutes } from '../logic/routes'
import { getToken } from './auth'

export class ApiError extends Error {
  constructor(status, code, message, data = null) {
    super(message)
    this.status = status
    this.code = code
    this.data = data // full response body, e.g. the newer save on a 409
  }
}

const viaRoutes = createRoutes(API_URLS)
const PROXY_DOWN = 502 // the site's forwarder could not reach the API (hosting/functions/api)

// Calls the PokeFocus Function. Authenticated calls carry the Neon Auth JWT; on a 401 the
// token is re-minted once (it may have just expired) before giving up.
async function request(path, { method = 'GET', body, auth = true } = {}, retried = false) {
  const headers = { 'Content-Type': 'application/json' }
  if (auth) headers.Authorization = `Bearer ${await getToken({ force: retried })}`
  let res
  try {
    res = await viaRoutes(async (base) => {
      const answer = await fetch(`${base}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
      if (answer.status === PROXY_DOWN) throw new Error('This address can’t reach the API')
      return answer
    })
  } catch {
    throw new ApiError(0, 'network', 'Can’t reach the server. Check your connection.')
  }
  if (res.status === 401 && auth && !retried) return request(path, { method, body, auth }, true)
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'error', data?.message ?? 'Something went wrong. Please try again.', data)
  return data
}

export const api = {
  me: () => request('/me'),
  updateMe: (patch) => request('/me', { method: 'PUT', body: patch }),
  setTraining: (until) => request('/me/training', { method: 'PUT', body: { until } }), // ISO end time, or null
  usernameAvailable: (name) => request(`/usernames/${encodeURIComponent(name)}`, { auth: false }),
  mySessions: () => request('/sessions'),
  uploadSessions: (sessions) => request('/sessions', { method: 'POST', body: { sessions } }),
  leaderboard: ({ signedIn, scope = 'global', offset = 0, limit = 20 }) =>
    request(`/leaderboard?scope=${scope}&offset=${offset}&limit=${limit}`, { auth: signedIn }),

  // friends — other trainers are always addressed by username
  friends: () => request('/friends'),
  friendsLive: () => request('/friends/live'), // { now, friends: [{ username, mode, running, endsAt }] } (logic/friendLive.js)
  requestFriend: (username) => request('/friends/requests', { method: 'POST', body: { username } }),
  acceptFriend: (username) => request(`/friends/requests/${encodeURIComponent(username)}/accept`, { method: 'POST' }),
  removeFriend: (username) => request(`/friends/${encodeURIComponent(username)}`, { method: 'DELETE' }),
  invite: () => request('/friends/invite'),
  connect: (invite) => request('/friends/connect', { method: 'POST', body: invite }),

  // the live timer shared by this trainer's devices (store/live.js)
  getLive: (since) => request(`/live${since ? `?since=${since}` : ''}`),
  putLive: (state, deviceId) => request('/live', { method: 'PUT', body: { state, deviceId } }),

  // cloud save
  getSave: () => request('/save'),
  putSave: (data, baseRev, confirmReset = false) => request('/save', { method: 'PUT', body: { data, baseRev, confirmReset } }),
}

// QR payload: pokefocus://add?u=<username>&e=<expiry>&t=<token>
export const inviteUrl = ({ username, exp, token }) =>
  `pokefocus://add?u=${encodeURIComponent(username)}&e=${exp}&t=${encodeURIComponent(token)}`

export function parseInvite(data) {
  const m = /^pokefocus:\/\/add\?(.+)$/.exec(data ?? '')
  if (!m) return null
  const q = Object.fromEntries(m[1].split('&').map((kv) => kv.split('=').map(decodeURIComponent)))
  return q.u && q.e && q.t ? { username: q.u, exp: Number(q.e), token: q.t } : null
}
