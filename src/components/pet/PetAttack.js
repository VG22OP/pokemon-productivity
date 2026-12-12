import { View } from 'react-native'
import { AttackEffect, ATTACK_MS } from '../pokemon/AttackEffect'

// The roaming pet's special attack: the same move and effect it uses on the Focus screen when a session ends
// (components/pokemon/AttackEffect.js), with its "<name> used <move>!" box.
//
// It is drawn in a band around the pet, not across the whole window: on a wide desktop the move keeps its
// Focus-screen size and the message box stays near the pet. `origin` is in window coordinates.
export { ATTACK_MS } // AttackEffect's own length: the pet stays put this long
const BAND = 720 // px wide

export function bandFor(petCenterX, windowWidth) {
  const width = Math.min(BAND, windowWidth)
  const left = Math.min(Math.max(0, petCenterX - width / 2), windowWidth - width)
  return { left, width }
}

export function PetAttack({ attack, line, stage, mega, onDone }) {
  const { band, origin, dir, reach, groundDy } = attack
  return (
    <View pointerEvents="none" style={{ position: 'fixed', top: 0, bottom: 0, left: band.left, width: band.width, zIndex: 21 }}>
      <AttackEffect line={line} stage={stage} origin={{ x: origin.x - band.left, y: origin.y }} dir={dir} reach={reach} groundDy={groundDy} mega={mega} onDone={onDone} />
    </View>
  )
}
