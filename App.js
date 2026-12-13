import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useKeepAwake } from 'expo-keep-awake'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useFonts } from 'expo-font'
import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque'
import { Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold } from '@expo-google-fonts/manrope'
import { Silkscreen_400Regular } from '@expo-google-fonts/silkscreen'
import { hydrate, useGame } from './src/store/game'
import { useUi } from './src/store/ui'
import { useAccount, bootstrap } from './src/store/account'
import { getLine } from './src/data/pokemon'
import { initAudio } from './src/services/audio'
import { initNotifications } from './src/services/notifications'
import { initDesktopAlerts } from './src/services/desktopAlerts'
import { initShortcuts } from './src/services/shortcuts'
import { ShortcutsSheet } from './src/components/ShortcutsSheet'
import { initAchievements } from './src/store/achievements'
import { ThemeProvider, useTheme } from './src/theme/ThemeContext'
import { TabBar } from './src/components/TabBar'
import { SideRail } from './src/components/SideRail'
import { AchievementsPanel } from './src/components/profile/AchievementsPanel'
import { useLayout } from './src/hooks/useLayout'
import { COLUMN_MAX } from './src/logic/layout'
import { PET_MODE, IN_DESKTOP_SHELL } from './src/config'
import { PetApp } from './src/pet/PetApp'
import { ToastHost } from './src/components/ToastHost'
import { SessionEndStage } from './src/components/session/SessionEndStage'
import { TrainerSheet } from './src/components/ranks/TrainerSheet'
import { PetPresence } from './src/components/pet/PetPresence'
import { ErrorBoundary } from './src/components/ui/ErrorBoundary'
import { MomentHost } from './src/components/pokemon/MomentHost'
import { FocusScreen } from './src/screens/FocusScreen'
import { TasksScreen } from './src/screens/TasksScreen'
import { RanksScreen } from './src/screens/RanksScreen'
import { ProfileScreen } from './src/screens/ProfileScreen'
import { PokedexScreen } from './src/screens/PokedexScreen'
import { ChooserScreen } from './src/screens/ChooserScreen'
import { SettingsScreen } from './src/screens/SettingsScreen'
import { FriendsScreen } from './src/screens/FriendsScreen'
import { DexEntryScreen } from './src/screens/DexEntryScreen'
import { AvatarPickerScreen } from './src/screens/AvatarPickerScreen'
import { AuthScreen } from './src/screens/AuthScreen'
import { UsernameScreen } from './src/screens/UsernameScreen'

const SCREENS = { focus: FocusScreen, tasks: TasksScreen, dex: PokedexScreen, ranks: RanksScreen, profile: ProfileScreen }

// Narrow subscriptions: the shell only re-renders when these change, never on EXP or timer ticks.
// which partner (not its EXP), as a stable string: "kanto:1" or null
const selectPartner = (s) => (s.partner ? `${s.partner.region}:${s.partner.index}` : null)
const selectStatus = (s) => s.status
const selectChoosing = (s) => s.choosing
const selectSettings = (s) => s.settings
const selectFriends = (s) => s.friends
const selectDexEntry = (s) => s.dexEntry
const selectAvatarPicker = (s) => s.avatarPicker

function Frame({ children }) {
  const { c, scheme } = useTheme()
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </View>
  )
}

// Sign in → trainer name → partner → the app.
function Shell() {
  const { c } = useTheme()
  const status = useAccount(selectStatus)
  const partner = useGame(selectPartner)
  const choosing = useUi(selectChoosing)
  const settings = useUi(selectSettings)
  const friends = useUi(selectFriends)
  const dexEntry = useUi(selectDexEntry)
  const avatarPicker = useUi(selectAvatarPicker)
  const [tab, setTab] = useState('focus')
  const layout = useLayout()
  const Screen = SCREENS[tab]

  // `tabs`: the five main screens with their navigation; anything else is a full page with its own back button
  let content
  let tabs = false
  if (status === 'loading')
    content = (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={c.ink3} />
      </View>
    )
  else if (status === 'signedOut') content = <AuthScreen />
  else if (status === 'needsUsername') content = <UsernameScreen />
  else if (!partner || choosing) content = <ChooserScreen next={!!partner} />
  else if (avatarPicker) content = <AvatarPickerScreen />
  else if (settings) content = <SettingsScreen />
  else if (friends) content = <FriendsScreen />
  else if (dexEntry) content = <DexEntryScreen />
  else {
    tabs = true
    content = <Screen key={tab} />
  }
  const bottomBar = tabs && !layout.rail

  // Layout (logic/layout.js): phone = full width with the bottom tab bar; wider web windows centre the screens in a
  // column, and on desktop a side rail replaces the tab bar. Overlays and toasts cover the area beside the rail,
  // above every screen, so actions on pushed pages (Friends) still confirm.
  const column =
    layout.kind === 'phone'
      ? { flex: 1 }
      : layout.kind === 'tablet'
        ? { flex: 1, width: '100%', maxWidth: COLUMN_MAX, alignSelf: 'center' }
        : { flex: 1, width: layout.contentWidth, marginLeft: layout.columnLeft } // centred on the window, not beside the rail
  return (
    <Frame>
      <View style={column}>
        <View style={{ flex: 1 }}>{content}</View>
        {bottomBar && <TabBar value={tab} onChange={setTab} />}
      </View>
      {tabs && layout.rail && (
        <View style={styles.rail}>
          <SideRail value={tab} onChange={setTab} />
        </View>
      )}
      {tabs && layout.panel && (
        <View style={[styles.panel, { width: layout.panelWidth }]}>
          <ErrorBoundary name="the achievements panel">
            <AchievementsPanel />
          </ErrorBoundary>
        </View>
      )}
      {/* overlays and toasts cover the whole window, rail and panel included */}
      {tabs && <MomentHost />}
      <ToastHost aboveTabBar={bottomBar} />
      <TrainerSheet />
      <SessionEndStage />
      <ShortcutsSheet />
      {status === 'ready' && partner && !IN_DESKTOP_SHELL && (
        <ErrorBoundary name="the roaming pet">
          <PetPresence />
        </ErrorBoundary>
      )}
    </Frame>
  )
}

const styles = StyleSheet.create({
  rail: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  panel: { position: 'absolute', right: 0, top: 0, bottom: 0 },
})

// The desktop pet (?mode=pet) gets its own small page; everything else is the app.
export default function App() {
  return PET_MODE ? <PetApp /> : <MainApp />
}

function MainApp() {
  // The screen never sleeps while the app is open: PokeFocus runs focus timers
  // and alarms the user watches from across the room.
  useKeepAwake()
  const [hydrated, setHydrated] = useState(false)
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Silkscreen_400Regular,
  })
  const partner = useGame(selectPartner)

  useEffect(() => {
    initAudio()
    // alerts and achievements are set up once the saved game (and any timer that was running) has loaded
    hydrate().finally(() => {
      setHydrated(true)
      initNotifications()
      initDesktopAlerts() // computers only: tab and tray countdown, heads-up (a no-op on the phone)
      initShortcuts() // computers only: keyboard shortcuts
      initAchievements()
    })
    bootstrap()
  }, [])

  const [region, index] = partner ? partner.split(':') : []
  const type = partner ? getLine(region, Number(index))?.type : undefined

  return (
    <SafeAreaProvider>
      <ThemeProvider habitat={type}>
        {hydrated && fontsLoaded ? <Shell /> : <View style={{ flex: 1, backgroundColor: '#0E1013' }} />}
      </ThemeProvider>
    </SafeAreaProvider>
  )
}
