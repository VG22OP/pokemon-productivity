import { Image } from 'expo-image'
import { spriteSource } from '../../data/sprites'

// Official artwork. `tint` turns it into a flat silhouette (locked or evolving).
export function PokemonSprite({ id, size, tint, style }) {
  return (
    <Image
      source={spriteSource(id)}
      style={[{ width: size, height: size }, style]}
      contentFit="contain"
      tintColor={tint}
      transition={0}
      accessibilityIgnoresInvertColors
    />
  )
}
