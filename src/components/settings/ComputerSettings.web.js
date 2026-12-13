import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useDesktopPrefs, setDesktopPref } from '../../store/desktopPrefs'
import { openShortcuts } from '../../store/ui'
import { HEADS_UP_CHOICES } from '../../logic/desktopAlerts'
import { notificationPermission, requestNotifications, testNotification } from '../../services/notifications'
import { inDesktopShell } from '../../services/desktopShell'
import { useTheme } from '../../theme/ThemeContext'
import { AppText } from '../ui/AppText'
import { PressableScale } from '../ui/PressableScale'
import { SectionLabel } from '../ui/SectionLabel'
import { Segmented } from '../ui/Segmented'
import { KeyCap } from '../ui/KeyCap'
import { GLASS, Card, Row, Toggle } from './SettingsControls'

// Settings > On this computer (web app and desktop app): how this computer tells you about the timer. Kept on
// this computer only (store/desktopPrefs.js), so none of it reaches the phone.

const HEADS_UP_OPTIONS = HEADS_UP_CHOICES.map((m) => ({ key: m, label: m ? `${m} min` : 'Off' }))

const NOTIFY_DETAIL = {
  granted: 'On. You get one when a session ends while you are in another window',
  unknown: 'Get a notification when a session ends while you are in another window',
  denied: 'Blocked. Allow notifications for this site in your browser’s settings to get them',
}

// A small glass pill button for the right of a row.
function RowButton({ title, icon, onPress }) {
  const { c } = useTheme()
  return (
    <PressableScale onPress={onPress} label={title}>
      <View style={styles.pill}>
        <Ionicons name={icon} size={15} color={c.ink} />
        <AppText role="label">{title}</AppText>
      </View>
    </PressableScale>
  )
}

function NotificationsCard() {
  const [state, setState] = useState(notificationPermission)
  // the browser's own site settings can change it while this page is open
  useEffect(() => {
    const refresh = () => setState(notificationPermission())
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])
  const right =
    state === 'unknown' ? (
      <RowButton title="Turn on" icon="notifications-outline" onPress={() => requestNotifications().then(setState)} />
    ) : state === 'granted' ? (
      <RowButton title="Test" icon="paper-plane-outline" onPress={testNotification} />
    ) : null
  return (
    <Card>
      <Row icon={state === 'granted' ? 'notifications' : 'notifications-outline'} title="Desktop notifications" detail={NOTIFY_DETAIL[state]} right={right} />
    </Card>
  )
}

export function ComputerSettings() {
  const prefs = useDesktopPrefs()
  const shell = inDesktopShell()
  return (
    <View style={{ gap: 12 }}>
      <SectionLabel>On this computer</SectionLabel>
      <NotificationsCard />
      <Card>
        <Row icon="time-outline" title="Heads-up before the end" detail="A reminder with a Pause button, so you can wrap up before the alarm" />
        <View style={{ paddingBottom: 14 }}>
          <Segmented label="Heads-up before the end" options={HEADS_UP_OPTIONS} value={prefs.headsUpMin} onChange={(m) => setDesktopPref('headsUpMin', m)} />
        </View>
      </Card>
      {shell ? (
        <Card>
          <Row
            icon="albums-outline"
            title="Pop up when time’s up"
            detail="Bring PokeFocus to the front when a session ends. Off: its taskbar button flashes instead. If the window is closed, it always reopens to ring"
            right={<Toggle value={prefs.raiseOnEnd} onChange={(on) => setDesktopPref('raiseOnEnd', on)} label="Pop up when time's up" />}
          />
        </Card>
      ) : (
        <Card>
          <Row
            icon="browsers-outline"
            title="Timer in the tab"
            detail="Show the countdown in this tab’s title and icon, so you can see it from any other tab"
            right={<Toggle value={prefs.tabTimer} onChange={(on) => setDesktopPref('tabTimer', on)} label="Timer in the tab" />}
          />
        </Card>
      )}
      <Card>
        <Row
          icon="keypad-outline"
          title="Keyboard shortcuts"
          detail="Space starts or pauses, Esc stops the alarm. Press ? anytime for the full list"
          right={<Toggle value={prefs.shortcuts} onChange={(on) => setDesktopPref('shortcuts', on)} label="Keyboard shortcuts" />}
        />
        <PressableScale onPress={openShortcuts} label="Show all keyboard shortcuts" scaleTo={0.98}>
          <View style={styles.listLink}>
            <KeyCap label="?" />
            <AppText role="label" tone="ink2" style={{ flex: 1 }}>
              Show all shortcuts
            </AppText>
            <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.5)" />
          </View>
        </PressableScale>
      </Card>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: GLASS.tile, borderWidth: 1, borderColor: GLASS.edge, borderBottomWidth: 3, borderBottomColor: GLASS.ledge },
  listLink: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 14 },
})
