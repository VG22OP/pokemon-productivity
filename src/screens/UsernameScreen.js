import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { claimUsername, signOut } from '../store/account'
import { api } from '../services/api'
import { feedback } from '../services/feedback'
import { useTheme } from '../theme/ThemeContext'
import { AppText } from '../components/ui/AppText'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/TextField'
import { Reveal } from '../components/ui/Reveal'

const RULE = /^[a-zA-Z0-9_]{3,16}$/

// Live availability: rules are checked instantly, the server is asked 400ms after typing stops.
function useAvailability(name) {
  const [state, setState] = useState('idle') // idle | invalid | checking | available | taken | offline
  const seq = useRef(0)
  useEffect(() => {
    if (!name) return setState('idle')
    if (!RULE.test(name)) return setState('invalid')
    setState('checking')
    const mine = ++seq.current
    const t = setTimeout(async () => {
      try {
        const { available } = await api.usernameAvailable(name)
        if (mine === seq.current) setState(available ? 'available' : 'taken')
      } catch {
        if (mine === seq.current) setState('offline')
      }
    }, 400)
    return () => clearTimeout(t)
  }, [name])
  return state
}

export function UsernameScreen() {
  const insets = useSafeAreaInsets()
  const { c, h } = useTheme()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const state = useAvailability(name)

  const status = {
    invalid: { error: 'Use 3–16 letters, numbers or underscores.' },
    taken: { error: 'That name is taken. Try another.' },
    offline: { error: 'Can’t check right now. Check your connection.' },
    available: { hint: 'Nice, it’s yours if you want it.' },
  }[state] ?? { hint: 'This is how you’ll appear on the leaderboard.' }

  const indicator =
    state === 'checking' ? (
      <ActivityIndicator size="small" color={c.ink3} style={{ marginRight: 12 }} />
    ) : state === 'available' ? (
      <Ionicons name="checkmark-circle" size={22} color={h.accent} style={{ marginRight: 12 }} />
    ) : null

  const submit = async () => {
    if (state !== 'available') return
    setBusy(true)
    setError(null)
    try {
      await claimUsername(name)
      feedback.quest()
    } catch (e) {
      feedback.locked()
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20, gap: 24 }}
      >
        <Reveal index={0} style={{ gap: 6 }}>
          <AppText role="hud" tone="ink3">
            One last thing
          </AppText>
          <AppText role="title" fit>
            Pick your trainer name
          </AppText>
          <AppText tone="ink2">Other trainers see it on the weekly leaderboard. You can’t share one.</AppText>
        </Reveal>

        <Reveal index={1}>
          <TextField
            label="Trainer name"
            prefix="@"
            value={name}
            onChangeText={(t) => setName(t.replace(/\s/g, ''))}
            error={error ?? status.error}
            hint={status.hint}
            placeholder="ash_ketchum"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={16}
            returnKeyType="done"
            onSubmitEditing={submit}
            right={indicator}
          />
        </Reveal>

        <View style={{ flex: 1 }} />

        <Reveal index={2} style={{ gap: 8 }}>
          <Button size="large" title="Continue" disabled={state !== 'available'} loading={busy} onPress={submit} feedback={null} />
          <Button title="Use a different account" variant="quiet" onPress={signOut} />
        </Reveal>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
