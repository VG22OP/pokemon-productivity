import { memo } from 'react'
import { Image } from 'expo-image'
import { sprite } from '../../data/sprites'
import { species } from '../../data/pokemon'
import { growFraction } from '../../data/sizing'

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
  const fraction = growFraction(dims, info.stage)
  return fraction === null ? null : fit * fraction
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
// asleep: draw the species' closed-eye still (assets/pokemon/sleep, one per form, with the eyes painted
//   out of the GIF's first frame) instead of the animated model. The body still breathes via the parent.
// still: show the first frame only. For silhouettes in long lists, where decoding every animation costs a lot.
export const PokemonSprite = memo(function PokemonSprite({ id, fit = 120, maxScale, tint, flip, centered, grow, asleep, still, style }) {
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
      source={asleep && s.sleep ? s.sleep : s.src}
      style={[size, transform.length ? { transform } : null, style]}
      contentFit="contain"
      tintColor={tint}
      transition={0}
      autoplay={!still}
      accessibilityIgnoresInvertColors
    />
  )
})
