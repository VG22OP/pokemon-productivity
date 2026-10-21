import { createContext, useContext, useMemo } from 'react'
import { neutrals, habitats, shadows } from './tokens'

// PokeFocus is dark-only by design; the light tokens stay in tokens.js but are never selected.
const SCHEME = 'dark'

const ThemeContext = createContext(null)

// Every habitat gets a `chart` colour for data marks: the accent unless a darker one is declared.
const withChart = (h) => ({ ...h, chart: h.chart ?? h.accent })

// c = neutral chrome, h = the active type habitat
export function ThemeProvider({ habitat = 'grass', children }) {
  const scheme = SCHEME
  const value = useMemo(
    () => ({
      scheme,
      c: neutrals[scheme],
      h: withChart(habitats[habitat][scheme]),
      habitatOf: (type) => withChart(habitats[type][scheme]),
      shadow: shadows(scheme),
    }),
    [scheme, habitat],
  )
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)
