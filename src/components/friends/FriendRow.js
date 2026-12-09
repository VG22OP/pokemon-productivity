import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { AppText } from '../ui/AppText'
import { PressableScale } from '../ui/PressableScale'
import { Avatar, avatarOf, frameOf } from '../ui/Avatar'
import { TrainingBadge } from './TrainingBadge'

// A trainer row with their partner, and "Training" while a friend has a focus session running.
// `actions` are icon buttons; a `confirm` action asks once more inline (e.g. removing a friend) instead of acting on the first tap.
export function FriendRow({ friend, actions = [], last }) {
  const { c, h } = useTheme()
  const [confirming, setConfirming] = useState(null)

  return (
    <View style={[styles.row, { borderBottomColor: c.line, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth }]}>
      <View style={[styles.avatar, { backgroundColor: h.disc }]}>
        <Avatar id={avatarOf(friend)} size={40} frame={frameOf(friend)} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <AppText role="bodyStrong" fit style={{ flexShrink: 1 }}>
            @{friend.username}
          </AppText>
          {friend.training ? <TrainingBadge /> : null}
        </View>
        {friend.partnerName ? (
          <AppText role="caption" tone="ink3" fit>
            {friend.partnerName} · Lv{friend.partnerLevel}
          </AppText>
        ) : null}
      </View>
      {confirming ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <PressableScale onPress={() => setConfirming(null)} label="Keep">
            <View style={[styles.text, { borderColor: c.lineStrong }]}>
              <AppText role="label">Keep</AppText>
            </View>
          </PressableScale>
          <PressableScale
            onPress={() => {
              setConfirming(null)
              confirming.onPress()
            }}
            label={confirming.confirm}
            feedback="locked"
          >
            <View style={[styles.text, { backgroundColor: c.danger, borderColor: c.danger }]}>
              <AppText role="label" style={{ color: '#FFFFFF' }}>
                {confirming.confirm}
              </AppText>
            </View>
          </PressableScale>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {actions.map((a) => (
            <PressableScale key={a.label} onPress={() => (a.confirm ? setConfirming(a) : a.onPress())} label={a.label} feedback={a.primary ? 'select' : 'tap'}>
              <View style={[styles.icon, a.primary ? { backgroundColor: h.accent } : { backgroundColor: c.sunken }]}>
                <Ionicons name={a.icon} size={18} color={a.primary ? '#FFFFFF' : c.ink2} />
              </View>
            </PressableScale>
          ))}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
})
