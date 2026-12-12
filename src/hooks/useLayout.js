import { Platform, useWindowDimensions } from 'react-native'
import { layoutFor } from '../logic/layout'

// The layout for the current window (logic/layout.js). Re-renders only when the window is resized.
// Use `contentWidth`, not the window width, for anything sized to the screen's content.
export function useLayout() {
  const { width } = useWindowDimensions()
  return layoutFor(width, Platform.OS === 'web')
}
