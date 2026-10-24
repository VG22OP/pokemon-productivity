// How big each form of a line is drawn, as a share of the box it stands in. Within its band a form keeps
// its natural proportion to the line's biggest sprite; the bands don't overlap, so every evolution
// (and a Mega form, counted as the last form) is drawn bigger than the one before.
// Pure, so tests/sizing.test.mjs can check every line grows.
const BANDS = {
  2: [[0.62, 0.8], [1, 1]],
  3: [[0.55, 0.68], [0.75, 0.86], [1, 1]],
  4: [[0.5, 0.62], [0.68, 0.78], [0.84, 0.92], [1, 1]],
}

// dims: the largest side in px of each form of the line, in order.
export function growFraction(dims, stage) {
  const band = BANDS[dims.length]?.[stage]
  if (!band) return null
  return Math.min(band[1], Math.max(band[0], dims[stage] / Math.max(...dims)))
}
