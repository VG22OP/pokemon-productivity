import { useRef, useState } from 'react'
import { TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { PressableScale } from '../ui/PressableScale'
import { AppText } from '../ui/AppText'
import { MAX_ACTIVE_TASKS } from '../../data/pokemon'
import { useTheme } from '../../theme/ThemeContext'
import { radius, type } from '../../theme/tokens'

// Composer: a pill field with a send control that only lights up when there is text.
// Clearing resets both React state and the native field: on Android, clearing only the
// state can lose a race with the keyboard's predictive text and leave the old text behind.
// `full`: five tasks are open, so the field is closed and says why. The same limit is enforced in
// the store (addTask), so a refused add, however it got here, is explained too and the text is kept.
export function TaskInput({ onAdd, full, added = 0 }) {
  const { c, h } = useTheme()
  const inputRef = useRef(null)
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const [refused, setRefused] = useState(false)
  const ready = text.trim().length > 0 && !full

  const submit = () => {
    if (!ready) return
    const result = onAdd(text)
    if (result && !result.ok && result.reason === 'full') {
      setRefused(true)
      return
    }
    setRefused(false)
    setText('')
    inputRef.current?.clear()
  }

  return (
    <View style={{ gap: 8 }}>
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        height: 52,
        paddingLeft: 18,
        paddingRight: 6,
        borderRadius: 18,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: focused ? c.ink : c.lineStrong,
        opacity: full ? 0.6 : 1,
      }}
    >
      <TextInput
        ref={inputRef}
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={!full}
        placeholder={full ? 'Daily task limit reached' : 'Add a task'}
        placeholderTextColor={c.ink3}
        keyboardAppearance="dark"
        maxLength={80}
        returnKeyType="done"
        submitBehavior="submit"
        accessibilityLabel="New task"
        style={[type.body, { flex: 1, height: 52, color: c.ink }]}
      />
      <PressableScale onPress={submit} disabled={!ready} label="Add task" feedback="select">
        <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: ready ? h.accent : c.sunken }}>
          <Ionicons name="arrow-up" size={20} color={ready ? '#FFFFFF' : c.ink3} />
        </View>
      </PressableScale>
    </View>
    {(full || refused) && (
      <AppText role="caption" tone="ink2" style={{ paddingHorizontal: 18 }}>
        {`Maximum tasks added per day = ${MAX_ACTIVE_TASKS}. Come back tomorrow for more.`}
      </AppText>
    )}
    </View>
  )
}
