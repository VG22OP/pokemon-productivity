import { useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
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
import { initAchievements } from './src/store/achievements'
import { ThemeProvider, useTheme } from './src/theme/ThemeContext'
import { TabBar } from './src/components/TabBar'
import { ToastHost } from './src/components/ToastHost'
import { SessionEndStage } from './src/components/session/SessionEndStage'
import { TrainerSheet } from './src/components/ranks/TrainerSheet'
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
  const Screen = SCREENS[tab]

  let content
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
  else
    content = (
      <>
        <View style={{ flex: 1 }}>
          <Screen key={tab} />
        </View>
        <TabBar value={tab} onChange={setTab} />
        <MomentHost />
      </>
    )

  // Toasts render above every screen, so actions on pushed pages (Friends) still confirm.
  return (
    <Frame>
      {content}
      <ToastHost />
      <TrainerSheet />
      <SessionEndStage />
    </Frame>
  )
}

export default function App() {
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
