import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppText } from './AppText'
import { Reveal } from './Reveal'

// One layout for every tab: 20px side margins, 24px between sections, the same header.
// Sections own nothing outside themselves; this component owns all the spacing between them.
export const GUTTER = 20
export const SECTION_GAP = 24

export function Screen({ title, subtitle, right, children, keyboard }) {
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: insets.top + 16, paddingBottom: 32, gap: SECTION_GAP }}
      keyboardShouldPersistTaps={keyboard ? 'handled' : 'never'}
      showsVerticalScrollIndicator={false}
    >
      {title ? (
        <Reveal index={0} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            {typeof title === 'string' ? (
              <AppText role="title" fit style={{ flexShrink: 1 }}>
                {title}
              </AppText>
            ) : (
              title
            )}
            {right}
          </View>
          {subtitle ? <AppText tone="ink2">{subtitle}</AppText> : null}
        </Reveal>
      ) : null}
      {children}
    </ScrollView>
  )
}
