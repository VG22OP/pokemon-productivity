import { useEffect, useState } from 'react'
import { useFonts } from 'expo-font'
import { Silkscreen_400Regular } from '@expo-google-fonts/silkscreen'
import { hydrate, useGame } from '../store/game'
import { useAccount, bootstrap } from '../store/account'
import { getLine } from '../data/pokemon'
import { initAudio } from '../services/audio'
import { reportStatus } from '../services/desktopShell'
import { ThemeProvider } from '../theme/ThemeContext'
import { ErrorBoundary } from '../components/ui/ErrorBoundary'
import { PetPresence } from '../components/pet/PetPresence'

// The desktop pet's page (config.js PET_MODE): only the partner, walking along the bottom of a transparent,
// click-through window that the desktop shell (desktop/src-tauri) lays over the whole desktop while the pet is
// out of its Poké Ball.
//
// It is a full PokeFocus device underneath: it is signed in with the same account (the shell's own server holds
// the sign-in for all its windows), restores the cloud save, and follows the live timer, so a session started on
// any device makes the pet train. It has its own storage (another origin than the app window), so it never takes
// the app window's running session for its own. It never presses anything itself, so it never owns, finishes or rewards a session;
// no alarm, notification or keep-awake runs here. Its sounds (a tap: type sound and cry) follow the account's
// Sound setting, and its effects take the partner's type colours (ThemeProvider), as in the app.
//
// The shell learns the account status (services/desktopShell.js), and opens the app to sign in when needed.

const PET_BOTTOM = 6 // px above the bottom of the work area (the window already stops at the taskbar)

function makeTransparent() {
  for (const el of [document.documentElement, document.body, document.getElementById('root')]) {
    if (el) el.style.background = 'transparent'
  }
}

const selectStatus = (s) => s.status
const selectPartnerType = (s) => (s.partner ? (getLine(s.partner.region, s.partner.index)?.type ?? null) : null)

export function PetApp() {
  const [hydrated, setHydrated] = useState(false)
  const status = useAccount(selectStatus)
  const type = useGame(selectPartnerType)
  const hasPartner = type !== null
  // the pixel font of its sleeping Z z z (the pet draws no other text); it shows with a fallback until loaded
  useFonts({ Silkscreen_400Regular })

  useEffect(() => {
    makeTransparent()
    initAudio()
    hydrate().finally(() => setHydrated(true))
    bootstrap()
  }, [])

  useEffect(() => {
    reportStatus(status === 'ready' && !hasPartner ? 'noPartner' : status)
  }, [status, hasPartner])

  if (!hydrated || status !== 'ready' || !hasPartner) return null
  return (
    <ThemeProvider habitat={type}>
      <ErrorBoundary name="the desktop pet">
        <PetPresence bottom={PET_BOTTOM} />
      </ErrorBoundary>
    </ThemeProvider>
  )
}
