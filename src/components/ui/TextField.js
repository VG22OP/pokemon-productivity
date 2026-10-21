import { forwardRef, useState } from 'react'
import { TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { radius, type } from '../../theme/tokens'
import { AppText } from './AppText'
import { PressableScale } from './PressableScale'

// Label above, field, then either an error (danger) or a hint below. Never placeholder-as-label.
// secure: password field with a show/hide toggle. prefix: fixed text before the input (e.g. "@").
export const TextField = forwardRef(function TextField({ label, error, hint, secure, prefix, right, style, ...input }, ref) {
  const { c } = useTheme()
  const [focused, setFocused] = useState(false)
  const [hidden, setHidden] = useState(true)
  const border = error ? c.danger : focused ? c.ink : c.lineStrong

  return (
    <View style={[{ gap: 6 }, style]}>
      <AppText role="label" tone="ink2">
        {label}
      </AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 52, paddingLeft: 16, paddingRight: secure || right ? 4 : 16, borderRadius: radius.tile, borderWidth: focused || error ? 1.5 : 1, borderColor: border, backgroundColor: c.surface }}>
        {prefix ? (
          <AppText role="body" tone="ink3" style={{ marginRight: 2 }}>
            {prefix}
          </AppText>
        ) : null}
        <TextInput
          ref={ref}
          placeholderTextColor={c.ink3}
          keyboardAppearance="dark"
          secureTextEntry={secure && hidden}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
          style={[type.body, { flex: 1, height: 52, color: c.ink }]}
          {...input}
        />
        {secure ? (
          <PressableScale onPress={() => setHidden((v) => !v)} label={hidden ? 'Show password' : 'Hide password'}>
            <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={c.ink3} />
            </View>
          </PressableScale>
        ) : (
          right
        )}
      </View>
      {error ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={14} color={c.danger} />
          <AppText role="caption" tone="danger" style={{ flex: 1 }}>
            {error}
          </AppText>
        </View>
      ) : hint ? (
        <AppText role="caption" tone="ink3">
          {hint}
        </AppText>
      ) : null}
    </View>
  )
})
