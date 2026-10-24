import { View } from 'react-native'
import { species } from '../../data/pokemon'
import { useTheme } from '../../theme/ThemeContext'
import { PokemonSprite } from '../pokemon/PokemonSprite'

// A trainer's picture: a Pokémon on a disc in its own type colour. `id` is the trainer's chosen avatar
// species, or their partner's when they haven't chosen one. `ring` outlines it (the league colour).
export function Avatar({ id, size = 40, ring, children }) {
  const { c, habitatOf } = useTheme()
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
