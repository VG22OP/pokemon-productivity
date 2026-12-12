// Which layout the app uses at a given window size. Pure, so tests/layout.test.mjs can check the breakpoints;
// hooks/useLayout.js feeds it the live window size.
//
//   phone    the app as designed: full width, tab bar at the bottom. Always on native (the app is portrait-only).
//   tablet   web, wider than a phone: the same app in a centred column, tab bar at the bottom of that column.
//   desktop  web, a laptop or wider: the column is centred on the WINDOW (on a maximised laptop browser that is right
//            under the camera), a side rail on the left replaces the tab bar, and when there is room an achievements
//            panel sits on the right.
//
// The column stays phone-width on purpose: every screen is designed for one, and long lines are harder to read.

export const COLUMN_MAX = 560 // widest the screens get
export const RAIL_WIDTH = 232
export const PANEL_MIN = 280 // narrower than this, the achievements panel is left out (they stay in Profile)
export const PANEL_MAX = 380
export const SIDE_GAP = 16 // the least space between the column and the rail or panel
export const TABLET_MIN = 640 // below this a browser window is laid out like a phone
export const DESKTOP_MIN = 1024

// phone/tablet: columnLeft is null (the column is full width, or centred by the layout itself)
export function layoutFor(width, web) {
  const none = { rail: false, panel: false, panelWidth: 0, columnLeft: null }
  if (!web || width < TABLET_MIN) return { kind: 'phone', ...none, contentWidth: width }
  if (width < DESKTOP_MIN) return { kind: 'tablet', ...none, contentWidth: COLUMN_MAX }

  const contentWidth = Math.min(COLUMN_MAX, width - RAIL_WIDTH - SIDE_GAP * 2)
  // centred on the window; nudged right only if the rail would otherwise touch it
  const columnLeft = Math.max(RAIL_WIDTH + SIDE_GAP, Math.round((width - contentWidth) / 2))
  const room = width - (columnLeft + contentWidth) - SIDE_GAP
  const panel = room >= PANEL_MIN
  return { kind: 'desktop', rail: true, panel, panelWidth: panel ? Math.min(PANEL_MAX, room) : 0, columnLeft, contentWidth }
}
