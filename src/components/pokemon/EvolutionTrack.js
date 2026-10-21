import { View } from 'react-native'
import { EVOLVE_LEVELS } from '../../data/pokemon'
import { useTheme } from '../../theme/ThemeContext'
import { AppText } from '../ui/AppText'
import { PokemonSprite } from './PokemonSprite'

// Three discs joined by a hairline that fills with the type colour once the next form unlocks.
export function EvolutionTrack({ line, stage }) {
  const { c, habitatOf } = useTheme()
  const h = habitatOf(line.type)

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      {line.ids.map((id, i) => {
        const locked = i > stage
        const current = i === stage
        return (
          <View key={id} style={{ flex: i === 0 ? 0 : 1, flexDirection: 'row', alignItems: 'flex-start' }}>
            {i > 0 && (
              <View style={{ flex: 1, alignItems: 'center', marginTop: 26, gap: 6 }}>
                <AppText role="hud" tone="ink3">
                  Lv{EVOLVE_LEVELS[i - 1]}
                </AppText>
                <View style={{ alignSelf: 'stretch', height: 1, marginHorizontal: 6, backgroundColor: locked ? c.lineStrong : h.accent }} />
              </View>
            )}
            <View style={{ width: 80, alignItems: 'center', gap: 8 }}>
              <View
                style={{
                  width: 76,
                  height: 76,
                  borderRadius: 38,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: locked ? c.sunken : h.disc,
                  borderWidth: current ? 1.5 : 0,
                  borderColor: h.accent,
                }}
              >
                <PokemonSprite id={id} size={60} tint={locked ? c.ink3 : undefined} style={locked ? { opacity: 0.5 } : null} />
              </View>
              <AppText role="label" tone={current ? 'ink' : locked ? 'ink3' : 'ink2'} fit>
                {locked ? '???' : line.names[i]}
              </AppText>
            </View>
          </View>
        )
      })}
    </View>
  )
}
