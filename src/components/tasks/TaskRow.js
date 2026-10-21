import { memo } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { feedback } from '../../services/feedback'
import { AppText } from '../ui/AppText'
import { PressableScale } from '../ui/PressableScale'
import { PokeballCheck } from './PokeballCheck'

// A plain row on paper divided by a hairline; the whole left side toggles the task.
// Memoised with id-based callbacks, so checking one task re-renders only that row.
export const TaskRow = memo(function TaskRow({ task, onToggle, onRemove, last }) {
  const { c } = useTheme()

  const toggle = () => {
    if (task.done) feedback.tap()
    else feedback.catch()
    onToggle(task.id)
  }

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 56,
        borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
        borderBottomColor: c.lineStrong,
      }}
    >
      <Pressable
        onPress={toggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.done }}
        accessibilityLabel={task.title}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 }}
      >
        <PokeballCheck checked={task.done} />
        <AppText tone={task.done ? 'ink3' : 'ink'} style={{ flex: 1, textDecorationLine: task.done ? 'line-through' : 'none' }}>
          {task.title}
        </AppText>
      </Pressable>
      <PressableScale onPress={() => onRemove(task.id)} label={`Delete ${task.title}`}>
        <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={18} color={c.ink3} />
        </View>
      </PressableScale>
    </View>
  )
})
