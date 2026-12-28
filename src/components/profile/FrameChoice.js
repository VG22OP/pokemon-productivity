import { StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { TIERS } from '../../data/frames'
import { AppText } from '../ui/AppText'
import { Avatar } from '../ui/Avatar'
import { PressableScale } from '../ui/PressableScale'

const SIZE = 72

// One frame on the ladder, worn by the trainer's own picture. The one being worn is marked and moves;
// locked frames stay dimmed with a lock.
export function FrameChoice({ frame, avatarId, on, open, onPress }) {
  const { c, h } = useTheme()
  return (
    <PressableScale onPress={() => onPress(frame)} label={`${frame.name} frame, ${TIERS[frame.tier].label}${on ? ', wearing' : open ? '' : ', locked'}`} scaleTo={0.96}>
      <View style={[styles.item, { borderColor: on ? h.accent : 'transparent', backgroundColor: on ? h.soft : 'transparent' }]}>
        <View style={{ opacity: open ? 1 : 0.55 }}>
          <Avatar id={avatarId} size={SIZE} frame={frame.id} animated={on} />
        </View>
        {(on || !open) && (
          <View style={[styles.badge, { backgroundColor: on ? h.accent : c.inverse }]}>
            <Ionicons name={on ? 'checkmark' : 'lock-closed'} size={on ? 12 : 11} color={on ? '#FFFFFF' : c.onInverse} />
          </View>
        )}
        <AppText role="label" fit style={{ maxWidth: SIZE + 8 }}>
          {frame.name}
        </AppText>
      </View>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  item: { alignItems: 'center', gap: 10, paddingHorizontal: 9, paddingTop: 12, paddingBottom: 6, borderRadius: radius.tile, borderWidth: 1.5 },
  badge: { position: 'absolute', bottom: 28, right: 2, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
})
