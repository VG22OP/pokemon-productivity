import { ScrollView, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useGame, setAvatar } from '../store/game'
import { closeAvatarPicker, toast } from '../store/ui'
import { REGIONS, species } from '../data/pokemon'
import { useTheme } from '../theme/ThemeContext'
import { feedback } from '../services/feedback'
import { AppText } from '../components/ui/AppText'
import { Avatar } from '../components/ui/Avatar'
import { PressableScale } from '../components/ui/PressableScale'
import { SectionLabel } from '../components/ui/SectionLabel'
import { GUTTER } from '../components/ui/Screen'

const selectDex = (s) => s.dex
const selectAvatar = (s) => s.settings.avatar
const selectPartnerId = (s) => s.partner?.region

// Choose your profile picture from every Pokémon form you have registered, evolutions and Megas included.
// It is yours alone: it doesn't change when you switch partner or companion.
export function AvatarPickerScreen() {
  const insets = useSafeAreaInsets()
  const { c, h } = useTheme()
  const dex = useGame(selectDex)
  const chosen = useGame(selectAvatar)
  useGame(selectPartnerId)

  const pick = (id) => {
    feedback.select()
    setAvatar(id)
    toast(id ? `${species(id).name} is your profile picture` : 'Your partner is your profile picture')
    closeAvatarPicker()
  }
  const lines = REGIONS.flatMap((r) => r.starters).filter((l) => l.ids.some((id) => dex[id]))

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, paddingTop: insets.top + 8, paddingBottom: 12 }}>
        <PressableScale onPress={closeAvatarPicker} label="Back">
          <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, borderWidth: 1, borderColor: c.lineStrong }}>
            <Ionicons name="chevron-back" size={20} color={c.ink} />
          </View>
        </PressableScale>
        <View style={{ flex: 1 }}>
          <AppText role="title">Profile picture</AppText>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 32, gap: 22 }} showsVerticalScrollIndicator={false}>
        <PressableScale onPress={() => pick(null)} label="Use my partner">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: chosen === null ? h.soft : c.surface, borderWidth: 1, borderColor: chosen === null ? h.accent : c.lineStrong }}>
            <Ionicons name="paw-outline" size={20} color={c.ink} />
            <View style={{ flex: 1 }}>
              <AppText role="bodyStrong">Use my partner</AppText>
              <AppText role="caption" tone="ink2">
                Follows whoever you are raising
              </AppText>
            </View>
            {chosen === null && <Ionicons name="checkmark-circle" size={22} color={h.accent} />}
          </View>
        </PressableScale>

        {lines.map((line) => (
          <View key={line.key} style={{ gap: 10 }}>
            <SectionLabel>{line.stageNames[0]} line</SectionLabel>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
              {line.ids.filter((id) => dex[id]).map((id) => {
                const on = chosen === id
                return (
                  <PressableScale key={id} onPress={() => pick(id)} label={species(id).name} role="radio" accessibilityState={{ selected: on }}>
                    <View style={{ alignItems: 'center', gap: 6, width: 78 }}>
                      <Avatar id={id} size={72} ring={on ? h.accent : undefined} />
                      <AppText role="caption" tone={on ? 'ink' : 'ink2'} fit>
                        {species(id).name}
                      </AppText>
                    </View>
                  </PressableScale>
                )
              })}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  )
}
