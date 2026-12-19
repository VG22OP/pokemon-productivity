import { useCallback, useState } from 'react'
import { feedback } from '../../services/feedback'
import { playOnce, SETTLE } from './usePetDrag'

// Stand-by for the roaming pet (web only: used by RoamingPet.web.js). A right-click on the pet plants it where it
// stands; it then only paces one step out and back (logic/pet.js standByMove). Another right-click lets it roam.
//
// Like its walking height, this belongs to this screen's pet: kept in this screen's localStorage, never synced.
// The frame loop reads it from the walk state (`walk.current.standBy`), so turning it on or off never waits for
// React; React only re-renders for the ground marker and the tooltip.

const KEY = 'pokefocus:pet-standby'

export function savedStandBy() {
  try {
    return window.localStorage?.getItem(KEY) === '1'
  } catch {
    return false // storage blocked: it roams
  }
}

function saveStandBy(on) {
  try {
    window.localStorage?.setItem(KEY, on ? '1' : '0')
  } catch (error) {
    console.error('PokeFocus: could not remember whether the pet stands by', error)
  }
}

// walk: the frame loop's state; body: the sprite element; idle: its idle animation
export function usePetStandBy({ walk, body, idle }) {
  const [standBy, setStandBy] = useState(() => walk.current.standBy)

  const onContextMenu = useCallback(
    (e) => {
      e.preventDefault() // the right-click is the pet's, not the page's menu
      const w = walk.current
      if (w.dragging) return
      const on = !w.standBy
      w.standBy = on
      w.anchor = w.x
      w.side = w.dir
      w.target = w.x
      w.restUntil = performance.now() + 700 // it takes a beat before the new way of moving
      w.wake?.()
      saveStandBy(on)
      setStandBy(on)
      feedback.select()
      playOnce(body.current, SETTLE, idle)
    },
    [walk, body, idle],
  )

  return { standBy, onContextMenu }
}
