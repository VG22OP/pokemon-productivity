import { useEffect, useRef, useState } from 'react'
import { usePetOut } from '../../hooks/usePetOut'
import { RoamingPet } from './RoamingPet'
import { petReturned } from '../../services/desktopShell'

// The roaming pet, when it is out of its Poké Ball (services/petPresence.js: the Poké Ball button on the Focus
// screen, or the desktop tray). Taken out, it bursts from the ball; called back, it is drawn back in, and only
// then leaves the screen.
//
// presence: 'arriving' (the come-out animation plays), 'here', or 'leaving' (the return animation plays, then
// onGone). `announce` is true only for a change made now, so finding it already out on load is silent.
// `ball`: for a change made now with the Poké Ball button, where that ball is: the pet is thrown out of it and
// recalled into it (BallThrow.js). Without one (the tray, another tab) it just pops out and back in where it stands.
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function PetPresence(props) {
  const { out, loaded, fresh, ball } = usePetOut()
  const [presence, setPresence] = useState(out ? 'here' : null)
  const [announce, setAnnounce] = useState(false)
  const [thrownFrom, setThrownFrom] = useState(null)
  const wasLoaded = useRef(loaded)

  useEffect(() => {
    // the value was already known, so this is a change made now (or the shell opened us for one: `fresh`)
    const live = wasLoaded.current || fresh
    wasLoaded.current = loaded
    if (!loaded) return
    setAnnounce(live)
    setThrownFrom(live && !reducedMotion() ? ball : null)
    if (out) setPresence('arriving')
    else setPresence((p) => (p && live && !reducedMotion() ? 'leaving' : null))
  }, [out, loaded, fresh, ball])

  // back in the ball (or never out): tell the desktop shell, which then closes the pet's window
  useEffect(() => {
    if (loaded && !out && !presence) petReturned()
  }, [loaded, out, presence])

  if (!presence) return null
  return (
    <RoamingPet
      {...props}
      presence={presence}
      announce={announce}
      ball={thrownFrom}
      onArrived={() => setPresence((p) => (p === 'arriving' ? 'here' : p))}
      onGone={() => setPresence((p) => (p === 'leaving' ? null : p))}
    />
  )
}
