import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Share, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api } from '../services/api'
import { feedback } from '../services/feedback'
import { useAccount, refreshFriends } from '../store/account'
import { closeFriends, toast } from '../store/ui'
import { useTheme } from '../theme/ThemeContext'
import { radius } from '../theme/tokens'
import { AppText } from '../components/ui/AppText'
import { PressableScale } from '../components/ui/PressableScale'
import { Segmented } from '../components/ui/Segmented'
import { SectionLabel } from '../components/ui/SectionLabel'
import { TextField } from '../components/ui/TextField'
import { GUTTER } from '../components/ui/Screen'
import { FriendRow } from '../components/friends/FriendRow'
import { MyQr } from '../components/friends/MyQr'
import { QrScanner } from '../components/friends/QrScanner'

const RULE = /^[a-zA-Z0-9_]{3,16}$/
const LIVE_MS = 30000 // how often the open list refreshes, so "Training" comes and goes on its own
// friends training right now first, the rest as the server sorted them (by name)
const trainingFirst = (list) => [...list.filter((f) => f.training), ...list.filter((f) => !f.training)]
const WAYS = [
  { key: 'name', label: 'By name' },
  { key: 'qr', label: 'My QR' },
  { key: 'scan', label: 'Scan' },
]

// "Does this trainer exist?" — the availability check answers it: taken means it exists.
function useTrainerLookup(name, me) {
  const [state, setState] = useState('idle') // idle | invalid | checking | found | missing | self
  useEffect(() => {
    if (!name) return setState('idle')
    if (!RULE.test(name)) return setState('invalid')
    if (name.toLowerCase() === me?.toLowerCase()) return setState('self')
    setState('checking')
    let live = true
    const t = setTimeout(async () => {
      try {
        const { available } = await api.usernameAvailable(name)
        if (live) setState(available ? 'missing' : 'found')
      } catch {
        if (live) setState('idle')
      }
    }, 350)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [name, me])
  return state
}

function AddByName({ me, onDone }) {
  const { c, h } = useTheme()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const state = useTrainerLookup(name, me)

  const send = async () => {
    if (state !== 'found' || busy) return
    setBusy(true)
    setError(null)
    try {
      const { status } = await api.requestFriend(name)
      feedback[status === 'accepted' ? 'quest' : 'select']()
      toast(status === 'accepted' ? `You’re now friends with @${name}` : `Request sent to @${name}`)
      setName('')
      onDone()
    } catch (e) {
      feedback.locked()
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const message = {
    invalid: { error: '3–16 letters, numbers or underscores.' },
    missing: { error: 'No trainer goes by that name.' },
    self: { error: 'That’s you!' },
    found: { hint: 'Trainer found. Send them a request.' },
  }[state] ?? { hint: 'They’ll get a request to accept.' }

  const ready = state === 'found'
  return (
    <TextField
      label="Trainer name"
      prefix="@"
      value={name}
      onChangeText={(t) => {
        setName(t.replace(/\s/g, ''))
        setError(null)
      }}
      error={error ?? message.error}
      hint={message.hint}
      placeholder="their_name"
      autoCapitalize="none"
      autoCorrect={false}
      maxLength={16}
      returnKeyType="send"
      onSubmitEditing={send}
      right={
        state === 'checking' || busy ? (
          <ActivityIndicator size="small" color={c.ink3} style={{ marginRight: 12 }} />
        ) : (
          <PressableScale onPress={send} disabled={!ready} label="Send friend request" feedback={null}>
            <View style={[styles.send, { backgroundColor: ready ? h.accent : c.sunken }]}>
              <Ionicons name="person-add" size={17} color={ready ? '#FFFFFF' : c.ink3} />
            </View>
          </PressableScale>
        )
      }
    />
  )
}

export function FriendsScreen() {
  const insets = useSafeAreaInsets()
  const { c } = useTheme()
  const { profile } = useAccount()
  const [way, setWay] = useState('name')
  const [data, setData] = useState(null)
  const [scanKey, setScanKey] = useState(0)

  const load = useCallback(async () => {
    const d = await refreshFriends()
    if (d) setData(d)
  }, [])

  useEffect(() => {
    load()
    const id = setInterval(load, LIVE_MS)
    return () => clearInterval(id)
  }, [load])

  const act = (fn, message) => async () => {
    try {
      await fn()
      if (message) toast(message)
    } catch (e) {
      toast(e.message)
    }
    load()
  }

  const onInvite = async (invite) => {
    try {
      const { username } = await api.connect(invite)
      feedback.quest()
      toast(`You’re now friends with @${username}`)
      setWay('name')
      load()
    } catch (e) {
      feedback.locked()
      toast(e.message)
      setScanKey((k) => k + 1) // remount the scanner so it can read again
    }
  }

  const trainingNow = data ? data.friends.filter((f) => f.training).length : 0

  const share = () =>
    Share.share({ message: `Train with me on PokeFocus! Add me as a friend: @${profile?.username}` }).catch(() => {})

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <PressableScale onPress={closeFriends} label="Back">
          <View style={[styles.round, { backgroundColor: c.surface, borderColor: c.lineStrong }]}>
            <Ionicons name="chevron-back" size={20} color={c.ink} />
          </View>
        </PressableScale>
        <AppText role="title" style={{ flex: 1 }}>
          Friends
        </AppText>
        <PressableScale onPress={share} label="Share invite">
          <View style={[styles.round, { backgroundColor: c.surface, borderColor: c.lineStrong }]}>
            <Ionicons name="share-outline" size={18} color={c.ink} />
          </View>
        </PressableScale>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: insets.bottom + 32, gap: 24 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ gap: 16 }}>
          <Segmented label="Add a friend" options={WAYS} value={way} onChange={setWay} />
          {way === 'name' && <AddByName me={profile?.username} onDone={load} />}
          {way === 'qr' && <MyQr username={profile?.username} />}
          {way === 'scan' && <QrScanner key={scanKey} onInvite={onInvite} />}
        </View>

        {!data ? (
          <ActivityIndicator color={c.ink3} />
        ) : (
          <>
            {data.incoming.length > 0 && (
              <View style={{ gap: 4 }}>
                <SectionLabel right={String(data.incoming.length)}>Requests</SectionLabel>
                {data.incoming.map((f, i, all) => (
                  <FriendRow
                    key={f.username}
                    friend={f}
                    last={i === all.length - 1}
                    actions={[
                      { icon: 'close', label: `Decline @${f.username}`, onPress: act(() => api.removeFriend(f.username)) },
                      { icon: 'checkmark', label: `Accept @${f.username}`, primary: true, onPress: act(() => api.acceptFriend(f.username), `You’re now friends with @${f.username}`) },
                    ]}
                  />
                ))}
              </View>
            )}

            <View style={{ gap: 4 }}>
              <SectionLabel right={trainingNow ? `${trainingNow} training` : String(data.friends.length)}>Your friends</SectionLabel>
              {data.friends.length === 0 ? (
                <View style={[styles.empty, { borderColor: c.lineStrong }]}>
                  <AppText role="bodyStrong">No friends yet</AppText>
                  <AppText tone="ink2" style={{ textAlign: 'center' }}>
                    Add someone by name or scan their code. Then you’ll race each other on the weekly board.
                  </AppText>
                </View>
              ) : (
                trainingFirst(data.friends).map((f, i, all) => (
                  <FriendRow
                    key={f.username}
                    friend={f}
                    last={i === all.length - 1}
                    actions={[{ icon: 'person-remove-outline', label: `Remove @${f.username}`, confirm: 'Remove', onPress: act(() => api.removeFriend(f.username), `Removed @${f.username}`) }]}
                  />
                ))
              )}
            </View>

            {data.outgoing.length > 0 && (
              <View style={{ gap: 4 }}>
                <SectionLabel right={String(data.outgoing.length)}>Sent</SectionLabel>
                {data.outgoing.map((f, i, all) => (
                  <FriendRow
                    key={f.username}
                    friend={f}
                    last={i === all.length - 1}
                    actions={[{ icon: 'close', label: `Cancel request to @${f.username}`, onPress: act(() => api.removeFriend(f.username), 'Request cancelled') }]}
                  />
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, paddingBottom: 16 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  send: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginRight: 2 },
  empty: { alignItems: 'center', gap: 6, padding: 24, borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.panel },
})
