import { View } from 'react-native'
import { species } from '../../data/pokemon'
import { useTheme } from '../../theme/ThemeContext'
import { PokemonSprite } from '../pokemon/PokemonSprite'
import { FrameArt, innerInset, innerRadius } from './FrameArt'

// A trainer's picture inside their frame: a square tile in the Pokémon's type colour, the
// frame drawn round it (components/ui/FrameArt.js). The tile's radius is the frame's inner radius, so the
// two stay concentric. `animated`: let the top tiers shine (only for single, larger pictures).
function FramedAvatar({ id, size, frame, animated, children }) {
  const { c, habitatOf } = useTheme()
  const info = species(id)
  const inset = innerInset(size)
  const inner = size - inset * 2
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          left: inset,
          top: inset,
          width: inner,
          height: inner,
          borderRadius: innerRadius(size),
          overflow: 'hidden',
          backgroundColor: info ? habitatOf(info.type).disc : c.sunken,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {info ? <PokemonSprite id={id} fit={Math.round(inner * 0.74)} maxScale={1.6} centered /> : null}
      </View>
      <FrameArt frameId={frame ?? 'classic'} size={size} animated={animated} />
      {children}
    </View>
  )
}

// A trainer's picture: a Pokémon on a disc in its own type colour. `id` is the trainer's chosen avatar
// species, or their partner's when they haven't chosen one. `ring` outlines it (the league colour).
// Pass `frame` (a frame id, or null for Classic) to show the picture in its frame instead of on the disc.
export function Avatar({ id, size = 40, ring, frame, animated, children }) {
  const { c, habitatOf } = useTheme()
  if (frame !== undefined) return <FramedAvatar id={id} size={size} frame={frame} animated={animated}>{children}</FramedAvatar>
  const info = species(id)
  const disc = info ? habitatOf(info.type).disc : c.sunken
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: disc, alignItems: 'center', justifyContent: 'center', borderWidth: ring ? 2.5 : 0, borderColor: ring }}>
      {info ? <PokemonSprite id={id} fit={Math.round(size * 0.68)} maxScale={1.6} centered /> : null}
      {children}
    </View>
  )
}

// What to show for someone on a leaderboard or friends list: their chosen picture, else their partner.
export const avatarOf = (entry) => entry?.avatarSpecies ?? entry?.partnerSpecies ?? null
// Their frame: null (Classic) when they wear none or the server doesn't send one.
export const frameOf = (entry) => entry?.frame ?? null
