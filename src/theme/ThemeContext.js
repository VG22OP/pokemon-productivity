import { createContext, useContext, useMemo } from 'react'
import { useColorScheme } from 'react-native'
import { neutrals, habitats, shadows } from './tokens'

const ThemeContext = createContext(null)

// c = neutral chrome, h = the active type habitat
export function ThemeProvider({ habitat = 'grass', children }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light'
  const value = useMemo(
    () => ({
      scheme,
      c: neutrals[scheme],
      h: habitats[habitat][scheme],
      habitatOf: (type) => habitats[type][scheme],
      shadow: shadows(scheme),
    }),
    [scheme, habitat],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)
