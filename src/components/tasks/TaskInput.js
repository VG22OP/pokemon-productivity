import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { PressableScale } from '../ui/PressableScale'
import { AppText } from '../ui/AppText'
import { useTheme } from '../../theme/ThemeContext'
import { radius, type } from '../../theme/tokens'
import { SUBJECTS } from '../../data/pokemon'

// Composer: a pill field with a send control that only lights up when there is text,
// and an optional subject tag underneath (tap again to clear).
export function TaskInput({ onAdd }) {
  const { c, h } = useTheme()
  const [text, setText] = useState('')
  const [subject, setSubject] = useState(null)
  const [focused, setFocused] = useState(false)
  const ready = text.trim().length > 0

  const submit = () => {
    if (!ready) return
    onAdd(text, subject)
    setText('')
  }

  return (
    <View style={{ gap: 12 }}>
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
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Add a task, e.g. NCERT Ch. 5 notes"
          placeholderTextColor={c.ink3}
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

      <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Subject">
        {SUBJECTS.map((s) => {
          const on = subject === s.key
          return (
            <PressableScale
              key={s.key}
              onPress={() => setSubject(on ? null : s.key)}
              role="radio"
              accessibilityState={{ selected: on }}
              label={s.label}
              containerStyle={{ flex: 1 }}
            >
              <View
                style={{
                  height: 34,
                  borderRadius: radius.pill,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 6,
                  backgroundColor: on ? c.inverse : 'transparent',
                  borderWidth: 1,
                  borderColor: on ? c.inverse : c.lineStrong,
                }}
              >
                <AppText role="label" tone={on ? 'onInverse' : 'ink2'} fit>
                  {s.label}
                </AppText>
              </View>
            </PressableScale>
          )
        })}
      </View>
    </View>
  )
}
