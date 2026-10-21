import { Image } from 'expo-image'
import { sprite } from '../../data/sprites'
import { species } from '../../data/pokemon'

// Share of the box per stage: [min, max]. Within its band a form keeps its natural proportion to
// the line's biggest sprite; the bands don't overlap, so every evolution is drawn bigger.
const STAGE_BAND = [
  [0.55, 0.68],
  [0.75, 0.86],
  [1, 1],
]

// Scale for a sprite: fit inside `fit` (px box), never above `maxScale`
// so small sprites are not blown up into mush.
export function spriteScale(id, fit, maxScale = 2.4) {
  const s = sprite(id)
  return Math.min(maxScale, fit / Math.max(s.w, s.h))
}

// grow: size relative to the whole evolution line instead of the sprite alone, so each
// evolution is visibly bigger. Without this a tall-eared Raichu would be shrunk to fit its
// ears and look smaller than Pikachu.
function growTarget(id, fit) {
  const info = species(id)
  if (!info || info.line.ids.length < 2) return null
  const dims = info.line.ids.map((x) => Math.max(sprite(x).w, sprite(x).h))
  const biggest = Math.max(...dims)
  const last = info.line.ids.length - 1
  const band = STAGE_BAND[info.stage === last ? 2 : Math.min(info.stage, 1)]
  return fit * Math.min(band[1], Math.max(band[0], dims[info.stage] / biggest))
}

export function spriteSize(id, fit, maxScale = 2.4, grow = false) {
  const s = sprite(id)
  const target = grow ? growTarget(id, fit) : null
  const k = target ? Math.min(maxScale, target / Math.max(s.w, s.h)) : spriteScale(id, fit, maxScale)
  return { width: Math.round(s.w * k), height: Math.round(s.h * k) }
}

// Animated 3D-model sprite at its own proportions. The element is exactly the sprite's
// size, so parents anchor it by its feet (bottom) instead of centring an empty box.
// tint: flat silhouette (locked / evolving). flip: face right.
// centered: shift so the body's visual centre of mass (not the GIF canvas) sits in the middle —
//   true for both axes (inside circles), 'x' for sideways only (where the feet must stay grounded).
// grow: size within its evolution line (see growTarget) wherever a Pokémon stands on its own.
export function PokemonSprite({ id, fit = 120, maxScale, tint, flip, centered, grow, style }) {
  const s = sprite(id)
  const size = spriteSize(id, fit, maxScale, grow)
  const [cx, cy] = s.c ?? [0.5, 0.5]
  const transform = []
  if (centered) {
    // translate happens before the mirror, so a flipped sprite needs the opposite shift
    transform.push({ translateX: (flip ? cx - 0.5 : 0.5 - cx) * size.width })
    if (centered !== 'x') transform.push({ translateY: (0.5 - cy) * size.height })
  }
  if (flip) transform.push({ scaleX: -1 })

  return (
    <Image
      source={s.src}
      style={[size, transform.length ? { transform } : null, style]}
      contentFit="contain"
      tintColor={tint}
      transition={0}
      autoplay
      accessibilityIgnoresInvertColors
    />
  )
}
