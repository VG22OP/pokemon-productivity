import { useRef, useState } from 'react'
import { TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { PressableScale } from '../ui/PressableScale'
import { useTheme } from '../../theme/ThemeContext'
import { radius, type } from '../../theme/tokens'

// Composer: a pill field with a send control that only lights up when there is text.
// Clearing resets both React state and the native field: on Android, clearing only the
// state can lose a race with the keyboard's predictive text and leave the old text behind.
export function TaskInput({ onAdd }) {
  const { c, h } = useTheme()
  const inputRef = useRef(null)
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const ready = text.trim().length > 0

  const submit = () => {
    if (!ready) return
    onAdd(text)
    setText('')
    inputRef.current?.clear()
  }

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        height: 52,
        paddingLeft: 18,
        paddingRight: 6,
        borderRadius: radius.pill,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: focused ? c.ink : c.lineStrong,
      }}
    >
      <TextInput
        ref={inputRef}
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder="Add a task"
        placeholderTextColor={c.ink3}
        keyboardAppearance="dark"
        maxLength={80}
        returnKeyType="done"
        submitBehavior="submit"
        accessibilityLabel="New task"
        style={[type.body, { flex: 1, height: 52, color: c.ink }]}
      />
      <PressableScale onPress={submit} disabled={!ready} label="Add task" feedback="select">
        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: ready ? h.accent : c.sunken }}>
          <Ionicons name="arrow-up" size={20} color={ready ? '#FFFFFF' : c.ink3} />
        </View>
      </PressableScale>
    </View>
  )
}
