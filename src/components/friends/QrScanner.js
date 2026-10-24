import { useRef, useState } from 'react'
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { parseInvite } from '../../services/api'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { AppText } from '../ui/AppText'
import { Button } from '../ui/Button'

const SIZE = 260

// Camera viewfinder for a friend's PokeFocus QR. Ignores any other QR, and stops after the
// first valid code so one scan sends exactly one connect request.
export function QrScanner({ onInvite }) {
  const { c, h } = useTheme()
  const [permission, requestPermission] = useCameraPermissions()
  const [hint, setHint] = useState(null)
  const handled = useRef(false)

  if (!permission)
    return (
      <View style={styles.center}>
        <ActivityIndicator color={c.ink3} style={{ height: SIZE }} />
      </View>
    )

  if (!permission.granted) {
    return (
      <View style={styles.center}>
      <View style={[styles.frame, { backgroundColor: c.surface, borderColor: c.lineStrong, padding: 24, gap: 14 }]}>
        <AppText role="heading" style={{ textAlign: 'center' }}>
          Camera access needed
        </AppText>
        <AppText tone="ink2" style={{ textAlign: 'center' }}>
          It’s only used to read a friend’s QR code.
        </AppText>
        {permission.canAskAgain ? (
          <Button title="Allow camera" icon="camera-outline" shape="rounded" onPress={requestPermission} />
        ) : (
          <Button title="Open settings" variant="secondary" shape="rounded" onPress={() => Linking.openSettings()} />
        )}
      </View>
      </View>
    )
  }

  return (
    <View style={[styles.center, { gap: 12 }]}>
      <View style={[styles.frame, { borderColor: h.accent }]}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (handled.current) return
            const invite = parseInvite(data)
            if (!invite) return setHint('That’s not a PokeFocus code.')
            handled.current = true
            onInvite(invite)
          }}
        />
        {/* corner brackets */}
        {[
          { top: 16, left: 16, borderTopWidth: 4, borderLeftWidth: 4 },
          { top: 16, right: 16, borderTopWidth: 4, borderRightWidth: 4 },
          { bottom: 16, left: 16, borderBottomWidth: 4, borderLeftWidth: 4 },
          { bottom: 16, right: 16, borderBottomWidth: 4, borderRightWidth: 4 },
        ].map((s, i) => (
          <View key={i} pointerEvents="none" style={[{ position: 'absolute', width: 36, height: 36, borderColor: '#FFFFFF', borderRadius: 6 }, s]} />
        ))}
      </View>
      <AppText role="caption" tone={hint ? 'danger' : 'ink3'}>
        {hint ?? 'Point at your friend’s PokeFocus QR'}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  // every state shares one centred column, so the box sits in the middle of the page
  center: { alignSelf: 'stretch', alignItems: 'center' },
  frame: { width: SIZE, height: SIZE, borderRadius: radius.panel, overflow: 'hidden', borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
})
