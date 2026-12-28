import { FlatList, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppText } from './AppText'
import { Reveal } from './Reveal'

// One layout for every tab: 20px side margins, 24px between sections, the same header.
// Sections own nothing outside themselves; this component owns all the spacing between them.
export const GUTTER = 20
export const SECTION_GAP = 24

const contentStyle = (insets) => ({ paddingHorizontal: GUTTER, paddingTop: insets.top + 16, paddingBottom: 32 })

function ScreenHeader({ title, subtitle, right }) {
  return (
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
  )
}

// The same layout for a screen too long to draw at once: only the rows near the visible part exist. `children` sit
// under the header; the rows own the spacing between themselves. Other props go to the FlatList.
export function ScreenList({ title, subtitle, right, children, ...list }) {
  const insets = useSafeAreaInsets()
  return (
    <FlatList
      contentContainerStyle={contentStyle(insets)}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <View style={{ gap: SECTION_GAP }}>
          <ScreenHeader title={title} subtitle={subtitle} right={right} />
          {children}
        </View>
      }
      {...list}
    />
  )
}

export function Screen({ title, subtitle, right, children, keyboard }) {
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      contentContainerStyle={[contentStyle(insets), { gap: SECTION_GAP }]}
      keyboardShouldPersistTaps={keyboard ? 'handled' : 'never'}
      showsVerticalScrollIndicator={false}
    >
      {title ? <ScreenHeader title={title} subtitle={subtitle} right={right} /> : null}
      {children}
    </ScrollView>
  )
}
