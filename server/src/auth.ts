import { createRemoteJWKSet, jwtVerify } from 'jose'
import type { MiddlewareHandler } from 'hono'

// Managed Auth JWTs: EdDSA, 15-minute lifetime, verified against the branch's JWKS.
// Issuer is the origin of NEON_AUTH_BASE_URL (both are injected into the Function).
const jwks = createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL!))
const issuer = new URL(process.env.NEON_AUTH_BASE_URL!).origin

export type AuthVars = { userId: string | null }

async function verify(header: string | undefined): Promise<string | null> {
  if (!header?.toLowerCase().startsWith('bearer ')) return null
  try {
    const { payload } = await jwtVerify(header.slice(7), jwks, { issuer })
    return typeof payload.sub === 'string' && payload.sub ? payload.sub : null
  } catch {
    return null
  }
}

// Rejects the request unless it carries a valid token.
export const requireUser: MiddlewareHandler<{ Variables: AuthVars }> = async (c, next) => {
  const userId = await verify(c.req.header('authorization'))
  if (!userId) return c.json({ error: 'unauthorized' }, 401)
  c.set('userId', userId)
  await next()
}

// Identifies the caller when a token is present, but lets anonymous requests through.
export const optionalUser: MiddlewareHandler<{ Variables: AuthVars }> = async (c, next) => {
  c.set('userId', await verify(c.req.header('authorization')))
  await next()
}
