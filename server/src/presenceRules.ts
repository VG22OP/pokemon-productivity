// What a device may say about its own running focus session. Pure (no database), so tests can run it.
// The value is the session's end time: friends see "Training" until then, so the status lapses by itself
// if the phone goes quiet, and nobody can claim to be training for longer than one session can last.

export const MAX_SESSION_MS = 61 * 60 * 1000 // the longest focus session (60 min) plus clock drift

export type TrainingUntil = { ok: true; until: Date | null } | { ok: false }

export function parseTrainingUntil(raw: unknown, now: number): TrainingUntil {
  if (raw === null) return { ok: true, until: null }
  const at = typeof raw === 'string' ? Date.parse(raw) : NaN
  if (!Number.isFinite(at) || at <= now || at > now + MAX_SESSION_MS) return { ok: false }
  return { ok: true, until: new Date(at) }
}

export const isTraining = (until: Date | null, now: number) => !!until && until.getTime() > now
