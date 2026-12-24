import { AUTH_URL, APP_ORIGIN } from '../config'

// Neon Managed Auth (Better Auth) over plain HTTP, the way a native app talks to it:
// sign in with email + password; the session lives in the platform cookie jar
// (credentials: 'include'); a short-lived JWT for the API comes from GET /token.

const MESSAGES = {
  USER_ALREADY_EXISTS: 'An account with this email already exists. Try signing in.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'An account with this email already exists. Try signing in.',
  INVALID_EMAIL_OR_PASSWORD: 'That email and password don’t match.',
  INVALID_EMAIL: 'Enter a valid email address.',
  PASSWORD_TOO_SHORT: 'Use at least 8 characters for your password.',
  PASSWORD_TOO_LONG: 'That password is too long.',
  INVALID_OTP: 'That code isn’t right. Check the email and try again.',
  OTP_EXPIRED: 'That code has expired. Send a new one.',
  TOO_MANY_ATTEMPTS: 'Too many tries. Send a new code.',
}

const UNREACHABLE = 'Can’t reach the server. Check your connection and try again.'

export class AuthError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

async function call(method, path, body) {
  let res
  try {
    res = await fetch(`${AUTH_URL}${path}`, {
      method,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Origin: APP_ORIGIN },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new AuthError('NETWORK', UNREACHABLE)
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    // the forwarder answered but Neon Auth is out of reach: offline, not signed out (store/account.js bootstrap)
    if (data?.code === 'PROXY_ERROR') throw new AuthError('NETWORK', UNREACHABLE)
    const code = data?.code ?? `HTTP_${res.status}`
    throw new AuthError(code, MESSAGES[code] ?? 'Something went wrong. Please try again.')
  }
  return data
}

let cached = null // { token, exp }

export async function signUp(email, password) {
  cached = null
  const data = await call('POST', '/sign-up/email', { email: email.trim(), password, name: email.trim().split('@')[0] })
  return data.user
}

export async function signIn(email, password) {
  cached = null
  const data = await call('POST', '/sign-in/email', { email: email.trim(), password })
  return data.user
}

export async function signOut() {
  cached = null
  await call('POST', '/sign-out', {}).catch(() => {})
}

// Forgotten password, in two steps by email code (Neon Auth's Email OTP). The server answers the same
// whether or not the email has an account, so this can't be used to find out who plays.
export async function requestPasswordReset(email) {
  await call('POST', '/forget-password/email-otp', { email: email.trim() })
}

export async function resetPassword(email, otp, password) {
  cached = null
  await call('POST', '/email-otp/reset-password', { email: email.trim(), otp: otp.trim(), password })
}

// The signed-in user, or null.
export async function currentUser() {
  const data = await call('GET', '/get-session')
  return data?.user ?? null
}

// JWT for the API, reused until a minute before it expires (they live 15 minutes).
export async function getToken({ force } = {}) {
  if (!force && cached && cached.exp - Date.now() > 60_000) return cached.token
  const data = await call('GET', '/token')
  const [, payload] = data.token.split('.')
  const { exp } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
  cached = { token: data.token, exp: exp * 1000 }
  return cached.token
}
