// Frames are laid out in a 100×100 box: a sharp-cornered square whose band is FRAME.band thick.
export const FRAME = { radius: 0, band: 11 }
export const innerInset = (size) => (FRAME.band / 100) * size
export const innerRadius = (size) => (Math.max(0, FRAME.radius - FRAME.band) / 100) * size
