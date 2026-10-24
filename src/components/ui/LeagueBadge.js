import { View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { leagueFor } from '../../data/leagues'
import { AppText } from './AppText'

// The weekly league as a small flat chip: a shield in the league colour and its name. Given the
// week's focus minutes it works the league out itself (data/leagues.js), the same way everywhere.
export function LeagueBadge({ minutes, league = leagueFor(minutes), size = 'md' }) {
  const small = size === 'sm'
  return (
    <View
      accessibilityLabel={`${league.name} league`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: small ? 4 : 6,
        height: small ? 22 : 28,
        paddingHorizontal: small ? 8 : 10,
        borderRadius: 14,
        backgroundColor: `${league.color}26`,
        alignSelf: 'flex-start',
      }}
    >
      <Ionicons name="shield" size={small ? 11 : 14} color={league.color} />
      <AppText role={small ? 'hud' : 'label'} style={{ color: league.color }}>
        {small ? league.name.toUpperCase() : league.name}
      </AppText>
    </View>
  )
}
