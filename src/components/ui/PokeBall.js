import Svg, { Circle, Path } from 'react-native-svg'
import { pokeball } from '../../theme/tokens'

// A full-colour Poké Ball: red top, white bottom, dark band and centre button. The outline icon for plain UI is
// PokeballIcon; this one is for where the ball itself is the point (the Take out button, the ball thrown to bring
// the partner out). `rim`: an outer ring colour, so the ball still reads on a red background.
// BUTTON_BALL_SIZE: the ball on the Take out button. The thrown and recalling balls (components/pet/BallThrow.js)
// start and end at exactly this size, right on top of it, so they read as that very ball leaving and coming back.
// 20 on the 36px-high button with 8px of padding before it: the ball sits exactly in the pill's round end.
export const BUTTON_BALL_SIZE = 20

// light: a lighter red top, for the ball on the maroon Take out button and the balls thrown from it.
export function PokeBall({ size = 24, rim, light = false }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {rim && <Circle cx="12" cy="12" r="11.6" fill={rim} />}
      <Path d="M1.5 12a10.5 10.5 0 0 1 21 0Z" fill={light ? pokeball.redLight : pokeball.red} />
      <Path d="M1.5 12a10.5 10.5 0 0 0 21 0Z" fill={pokeball.white} />
      <Circle cx="12" cy="12" r="10.5" fill="none" stroke={pokeball.band} strokeWidth="1.6" />
      <Path d="M1.5 12h21" stroke={pokeball.band} strokeWidth="2" />
      <Circle cx="12" cy="12" r="3.6" fill={pokeball.white} stroke={pokeball.band} strokeWidth="1.8" />
      {/* a highlight on the red, so it reads as round */}
      <Path d="M6 6.6a7.6 7.6 0 0 1 4-2.6" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    </Svg>
  )
}
