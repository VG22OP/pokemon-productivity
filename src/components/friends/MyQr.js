import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { api, inviteUrl } from '../../services/api'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { AppText } from '../ui/AppText'
import { Button } from '../ui/Button'
import { Logo } from '../ui/Logo'

const SIZE = 196

// Your invite as a QR code. Codes are signed and expire after 10 minutes, so this
// re-fetches a fresh one shortly before expiry while it stays on screen.
export function MyQr({ username }) {
  const { c } = useTheme()
  const [invite, setInvite] = useState(null)
  const [error, setError] = useState(null)
  const [now, setNow] = useState(Date.now())

  const load = useCallback(async () => {
    setError(null)
    try {
      setInvite(await api.invite())
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (invite && invite.exp - now < 30_000) load()
  }, [invite, now, load])

  const left = invite ? Math.max(0, Math.round((invite.exp - now) / 1000)) : 0
  return (
    <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 14 }}>
      <View style={{ width: SIZE + 32, height: SIZE + 32, borderRadius: radius.panel, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
        {invite ? (
          <QRCode value={inviteUrl(invite)} size={SIZE} color="#13161C" backgroundColor="#FFFFFF" ecl="M" />
        ) : error ? (
          <Button title="Try again" variant="secondary" icon="refresh" onPress={load} />
        ) : (
          <ActivityIndicator color="#13161C" />
        )}
        {invite ? (
          <View style={{ position: 'absolute', width: 44, height: 44, borderRadius: 12, backgroundColor: '#13161C', alignItems: 'center', justifyContent: 'center' }}>
            <Logo size={30} />
          </View>
        ) : null}
      </View>
      <View style={{ alignItems: 'center', gap: 2 }}>
        <AppText role="bodyStrong">@{username}</AppText>
        <AppText role="caption" tone="ink3">
          {error ? error : invite ? `Scan in person to become friends instantly · refreshes in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Making your code…'}
        </AppText>
      </View>
    </View>
  )
}
