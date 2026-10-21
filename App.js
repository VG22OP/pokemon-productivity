import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useFonts } from 'expo-font'
import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque'
import { Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold } from '@expo-google-fonts/manrope'
import { Silkscreen_400Regular } from '@expo-google-fonts/silkscreen'
import { hydrate, useGameState } from './src/store/game'
import { useUi } from './src/store/ui'
import { getLine } from './src/data/pokemon'
import { initAudio } from './src/services/audio'
import { ThemeProvider, useTheme } from './src/theme/ThemeContext'
import { TabBar } from './src/components/TabBar'
import { ToastHost } from './src/components/ToastHost'
import { MomentHost } from './src/components/pokemon/MomentHost'
import { FocusScreen } from './src/screens/FocusScreen'
import { TasksScreen } from './src/screens/TasksScreen'
import { PokedexScreen } from './src/screens/PokedexScreen'
import { TrainerScreen } from './src/screens/TrainerScreen'
import { ChooserScreen } from './src/screens/ChooserScreen'

const SCREENS = { focus: FocusScreen, tasks: TasksScreen, dex: PokedexScreen, trainer: TrainerScreen }

function Shell() {
  const { c, scheme } = useTheme()
  const { partner } = useGameState()
  const { choosing } = useUi()
  const [tab, setTab] = useState('focus')
  const Screen = SCREENS[tab]

  if (!partner || choosing) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <ChooserScreen next={!!partner} />
      </View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
        <Screen key={tab} />
      </View>
      <TabBar value={tab} onChange={setTab} />
      <ToastHost />
      <MomentHost />
    </View>
  )
}

export default function App() {
  const [hydrated, setHydrated] = useState(false)
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Silkscreen_400Regular,
  })
  const { partner } = useGameState()

  useEffect(() => {
    initAudio()
    hydrate().finally(() => setHydrated(true))
  }, [])

  const type = partner ? getLine(partner.region, partner.index)?.type : undefined

  return (
    <SafeAreaProvider>
      <ThemeProvider habitat={type}>
        {hydrated && fontsLoaded ? <Shell /> : <View style={{ flex: 1, backgroundColor: '#F5F6F7' }} />}
      </ThemeProvider>
    </SafeAreaProvider>
  )
}
