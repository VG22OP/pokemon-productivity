// Rules for what a cloud save write may do to the save already stored. Pure (no database), so
// tests/server.test.mjs can check them directly.

export type SaveData = Record<string, unknown>

const hasPartner = (d: SaveData | null | undefined) => !!d && typeof d.partner === 'object' && d.partner !== null

export type MergeResult = { ok: true; data: SaveData } | { ok: false; error: 'would_erase' }

// `incoming` is what a device sent, `current` what is stored (null for a first save).
//  - A save without a partner never replaces one with a partner, unless the trainer confirmed a reset.
//  - Fields the incoming save doesn't mention are kept (a phone on an older version doesn't know
//    about newer fields, and must not delete them by omission).
export function mergeSave(current: SaveData | null, incoming: SaveData, confirmReset: boolean): MergeResult {
  if (current && hasPartner(current) && !hasPartner(incoming) && !confirmReset) return { ok: false, error: 'would_erase' }
  return { ok: true, data: confirmReset ? incoming : { ...(current ?? {}), ...incoming } }
}
