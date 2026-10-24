import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { LEAGUES, leagueFor } from '../../data/leagues'
import { AppText } from '../ui/AppText'
import { ShieldEmblem } from '../ui/ShieldEmblem'

// The six league shields as achievements. A shield is earned by reaching its weekly minutes in any one
// week (the best week on record, counting this one); the one you are in right now is marked.
export function ShieldShelf({ bestWeek, thisWeek }) {
  const { c } = useTheme()
  const best = Math.max(bestWeek, thisWeek)
  const current = leagueFor(thisWeek).key
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 }}>
      {LEAGUES.map((l) => {
        const earned = best >= l.min
        return (
          <View key={l.key} style={{ width: '33.33%', alignItems: 'center', gap: 6 }} accessibilityLabel={`${l.name} shield, ${earned ? 'earned' : `earn it with ${l.min} minutes in a week`}`}>
            <ShieldEmblem league={l} width={86} locked={!earned} />
            <AppText role="label" tone={earned ? 'ink' : 'ink3'}>
              {l.name}
            </AppText>
            <AppText role="hud" style={{ color: l.key === current ? l.color : c.ink3 }}>
              {l.key === current ? 'Current' : l.min === 0 ? 'Start' : `${l.min}+ min`}
            </AppText>
          </View>
        )
      })}
    </View>
  )
}
