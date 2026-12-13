import { Easing } from 'react-native'

// ---------------------------------------------------------------------------
// PokeFocus design tokens
//
// Direction: a field-guide plate. Neutral paper-and-ink chrome, the official
// artwork on one flat disc of type colour, hairline structure, editorial type.
// Nostalgia lives in three small places: pixel annotations (LV, EXP, No.),
// the GBA-style EXP bar, and the battle dialogue box.
//
// Shape rule: large panels 20, rows and tiles 12, interactive controls full pill.
// ---------------------------------------------------------------------------

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 12: 48 }

export const radius = { panel: 20, tile: 12, chip: 6, pill: 9999 }

export const fonts = {
  display: 'BricolageGrotesque_700Bold',
  displayHeavy: 'BricolageGrotesque_800ExtraBold',
  body: 'Manrope_500Medium',
  bodySemi: 'Manrope_600SemiBold',
  bodyBold: 'Manrope_700Bold',
  pixel: 'Silkscreen_400Regular',
}

// Custom fonts carry their own weight, so roles never set fontWeight.
export const type = {
  timer: { fontFamily: fonts.displayHeavy, fontSize: 76, lineHeight: 82, letterSpacing: -2 },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 35, letterSpacing: -0.8 },
  name: { fontFamily: fonts.display, fontSize: 22, lineHeight: 27, letterSpacing: -0.4 },
  heading: { fontFamily: fonts.display, fontSize: 18, lineHeight: 23, letterSpacing: -0.2 },
  stat: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.6 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  hud: { fontFamily: fonts.pixel, fontSize: 10, lineHeight: 13, letterSpacing: 1 },
  hudLarge: { fontFamily: fonts.pixel, fontSize: 13, lineHeight: 16, letterSpacing: 0.5 },
}

export const motion = {
  ease: {
    out: Easing.bezier(0.19, 1, 0.22, 1),
    in: Easing.bezier(0.55, 0.05, 0.68, 0.19),
    inOut: Easing.bezier(0.455, 0.03, 0.515, 0.955),
    spring: Easing.bezier(0.34, 1.56, 0.64, 1),
  },
  duration: { press: 100, release: 200, small: 200, enter: 300, exit: 150 },
  stagger: 70,
}

// The Poké Ball's own colours: the Take out button and the ball thrown to bring the partner out (or call it back).
// Fixed in both themes, like the real thing. glow: the light a Pokémon turns into as it is called back.
// maroon / maroonDeep: the Take out button. redLight: the top of the ball drawn on it, lighter so it reads on maroon.
export const pokeball = { red: '#E3350D', redDeep: '#B52A0A', redLight: '#FF7A5C', white: '#F7F7F5', band: '#1C1E23', glow: '#FF5A3C', maroon: '#7B1E2B', maroonDeep: '#5A121D' }

// Neutral chrome: cool paper and ink. No colour of its own.
export const neutrals = {
  light: {
    bg: '#F5F6F7',
    surface: '#FFFFFF',
    sunken: '#EAECEF',
    line: 'rgba(18, 22, 30, 0.08)',
    lineStrong: 'rgba(18, 22, 30, 0.16)',
    ink: '#13161C',
    ink2: 'rgba(19, 22, 28, 0.62)',
    ink3: 'rgba(19, 22, 28, 0.40)',
    inverse: '#13161C',
    onInverse: '#F4F5F7',
    danger: '#C93A3A',
    shadow: { tight: 0.06, ambient: 0.07 },
  },
  dark: {
    bg: '#0E1013',
    surface: '#171A1F',
    sunken: '#111317',
    line: 'rgba(255, 255, 255, 0.07)',
    lineStrong: 'rgba(255, 255, 255, 0.14)',
    ink: '#EEF0F3',
    ink2: 'rgba(238, 240, 243, 0.62)',
    ink3: 'rgba(238, 240, 243, 0.38)',
    inverse: '#EEF0F3',
    onInverse: '#13161C',
    danger: '#F07272',
    shadow: { tight: 0.4, ambient: 0.32 },
  },
}

// Type palettes: the only source of colour in the app. All flat, no gradients.
// accent = actions and fills · accentInk = accent text on paper · soft = tinted wash
// disc = the flat plate behind the artwork · fx = attack colours (outer, mid, core)
export const habitats = {
  grass: {
    light: { accent: '#2F9461', accentInk: '#1F6B45', soft: 'rgba(47, 148, 97, 0.10)', disc: '#D9EDE0', fx: ['#3FA06A', '#86CC9E', '#E3F4E8'] },
    dark: { accent: '#4CC287', accentInk: '#8EE0B4', soft: 'rgba(76, 194, 135, 0.14)', disc: '#17271D', fx: ['#4CC287', '#2F9461', '#B4EACB'] },
  },
  water: {
    light: { accent: '#2C77D1', accentInk: '#1D569C', soft: 'rgba(44, 119, 209, 0.10)', disc: '#DAE7F7', fx: ['#2C77D1', '#82B3EC', '#FFFFFF'] },
    dark: { accent: '#5A9BEA', accentInk: '#A3C8F5', soft: 'rgba(90, 155, 234, 0.14)', disc: '#14202D', fx: ['#5A9BEA', '#2C77D1', '#D3E5FB'] },
  },
  fire: {
    light: { accent: '#E0622C', accentInk: '#A8431A', soft: 'rgba(224, 98, 44, 0.10)', disc: '#F8E0D2', fx: ['#E0622C', '#F5A04A', '#FFE3A8'] },
    dark: { accent: '#F07A45', accentInk: '#F7B596', soft: 'rgba(240, 122, 69, 0.14)', disc: '#2A1A14', fx: ['#F07A45', '#F5A04A', '#FFD58A'] },
  },
  electric: {
    // chart: the accent fails 3:1 on paper, so data marks use the darker ink (validated)
    light: { accent: '#C99200', accentInk: '#7F5C00', chart: '#7F5C00', soft: 'rgba(201, 146, 0, 0.12)', disc: '#F7EDC6', fx: ['#F2C200', '#FFE066', '#FFFFFF'] },
    dark: { accent: '#E8B820', accentInk: '#F5D879', soft: 'rgba(232, 184, 32, 0.14)', disc: '#2A2412', fx: ['#F2C200', '#FFE066', '#FFFBE0'] },
  },
  ghost: {
    light: { accent: '#7A52B8', accentInk: '#58368F', soft: 'rgba(122, 82, 184, 0.12)', disc: '#E9E0F5', fx: ['#7A52B8', '#B08BE6', '#EFE4FF'] },
    dark: { accent: '#A27BE0', accentInk: '#CDB4F5', soft: 'rgba(162, 123, 224, 0.16)', disc: '#211A2C', fx: ['#A27BE0', '#6E45B0', '#E6D7FF'] },
  },
  rock: {
    light: { accent: '#7D6E5B', accentInk: '#584C3E', soft: 'rgba(125, 110, 91, 0.12)', disc: '#EAE4DA', fx: ['#8C7B66', '#B5A48C', '#E2D8C6'] },
    dark: { accent: '#A8977F', accentInk: '#D2C4AE', soft: 'rgba(168, 151, 127, 0.14)', disc: '#221F1A', fx: ['#A8977F', '#7D6E5B', '#D9CDB8'] },
  },
  flying: {
    light: { accent: '#5C73D6', accentInk: '#3D4FA3', soft: 'rgba(92, 115, 214, 0.10)', disc: '#E0E5F8', fx: ['#7088E0', '#A9B8F0', '#EEF1FF'] },
    dark: { accent: '#8FA7F0', accentInk: '#C3D0F8', soft: 'rgba(143, 167, 240, 0.14)', disc: '#171B2B', fx: ['#8FA7F0', '#5E78D0', '#DCE4FF'] },
  },
  dragon: {
    light: { accent: '#1E9AA3', accentInk: '#146D74', soft: 'rgba(30, 154, 163, 0.10)', disc: '#D5EEF0', fx: ['#2BB0BA', '#78D0D6', '#E4F8F9'] },
    dark: { accent: '#3CBFC8', accentInk: '#8CE0E5', soft: 'rgba(60, 191, 200, 0.14)', disc: '#13262A', fx: ['#3CBFC8', '#1E8D95', '#C9F3F6'] },
  },
  psychic: {
    light: { accent: '#D14A82', accentInk: '#9C2F5E', soft: 'rgba(209, 74, 130, 0.10)', disc: '#F7DFEA', fx: ['#D9608F', '#EE9DBA', '#FFE8F1'] },
    dark: { accent: '#F06FA0', accentInk: '#F8B2CC', soft: 'rgba(240, 111, 160, 0.14)', disc: '#2B1823', fx: ['#F06FA0', '#C24478', '#FFD5E5'] },
  },
  fighting: {
    light: { accent: '#C23B40', accentInk: '#8F2529', soft: 'rgba(194, 59, 64, 0.10)', disc: '#F5DCDC', fx: ['#D24A4F', '#E88A8D', '#FFE4E4'] },
    dark: { accent: '#E0575B', accentInk: '#F5A3A5', soft: 'rgba(224, 87, 91, 0.14)', disc: '#2A1616', fx: ['#E0575B', '#B03338', '#FFD0D1'] },
  },
  dark: {
    light: { accent: '#5E6678', accentInk: '#3E4556', soft: 'rgba(94, 102, 120, 0.12)', disc: '#E2E4EA', fx: ['#6B7388', '#9AA2B6', '#DADDE6'] },
    dark: { accent: '#8A93A8', accentInk: '#BFC5D4', soft: 'rgba(138, 147, 168, 0.14)', disc: '#1B1D24', fx: ['#8A93A8', '#5A6176', '#D2D7E3'] },
  },
  fairy: {
    light: { accent: '#C24A87', accentInk: '#8F2F60', soft: 'rgba(194, 74, 135, 0.10)', disc: '#F7DFEB', fx: ['#D9609F', '#EE9DC6', '#FFE8F5'] },
    dark: { accent: '#F07AC8', accentInk: '#F8B8E3', soft: 'rgba(240, 122, 200, 0.14)', disc: '#2B1824', fx: ['#F07AC8', '#C2447E', '#FFD5EE'] },
  },
  steel: {
    light: { accent: '#5C77A3', accentInk: '#3D5478', soft: 'rgba(92, 119, 163, 0.10)', disc: '#DEE7F2', fx: ['#7088B0', '#A9BCD4', '#ECF2FA'] },
    dark: { accent: '#9AAFCB', accentInk: '#CBD8EA', soft: 'rgba(154, 175, 203, 0.14)', disc: '#1B212B', fx: ['#9AAFCB', '#5E7391', '#DCE6F2'] },
  },
}

// Two-layer shadow: tight contact edge + soft ambient, single top-down light.
export function shadows(scheme) {
  const o = neutrals[scheme].shadow
  return {
    card: [
      { shadowColor: '#0B1220', shadowOffset: { width: 0, height: 1 }, shadowOpacity: o.tight, shadowRadius: 2 },
      { shadowColor: '#0B1220', shadowOffset: { width: 0, height: 10 }, shadowOpacity: o.ambient, shadowRadius: 24, elevation: 3 },
    ],
  }
}
