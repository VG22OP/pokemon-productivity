import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useShallow } from 'zustand/react/shallow'
import { getLine, species, formKind } from '../data/pokemon'
import { lineKeyOf, lineStanding } from '../logic/rules'
import { moveFor } from '../data/moves'
import { dexNumber } from '../data/sprites'
import { useGame, setCompanion, choosePartner } from '../store/game'
import { useUi, closeDexEntry, openDexEntry, toast } from '../store/ui'
import { feedback } from '../services/feedback'
import { ThemeProvider, useTheme } from '../theme/ThemeContext'
import { radius } from '../theme/tokens'
import { AppText } from '../components/ui/AppText'
import { Button } from '../components/ui/Button'
import { PressableScale } from '../components/ui/PressableScale'
import { SectionLabel } from '../components/ui/SectionLabel'
import { GUTTER } from '../components/ui/Screen'
import { Habitat } from '../components/pokemon/Habitat'
import { PokemonSprite } from '../components/pokemon/PokemonSprite'
import { CompanionCard } from '../components/pokemon/CompanionCard'
import { PartnerCard } from '../components/pokemon/PartnerCard'

const selectDex = (s) => s.dex
const selectCompanion = (s) => s.companion
const selectStanding = (s) => ({ partner: s.partner, roster: s.roster, mastered: s.mastered })

// The line's forms in order; unlocked ones are tappable to switch the entry.
function Chain({ entry, dex }) {
  const { c, h } = useTheme()
  const tight = entry.line.ids.length > 3 // a Mega form makes four: narrower cells so the row still fits
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
      {entry.line.ids.map((id, i) => {
        const open = !!dex[id]
        const current = id === entry.id
        return (
          <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {i > 0 && <Ionicons name="chevron-forward" size={14} color={c.ink3} />}
            <PressableScale
              onPress={() => (open ? openDexEntry(id) : feedback.locked())}
              feedback={open && !current ? 'tap' : null}
              label={open ? entry.line.names[i] : 'Not registered yet'}
            >
              <View style={{ alignItems: 'center', gap: 4, width: tight ? 70 : 84 }}>
                <View
                  style={{
                    width: tight ? 56 : 64,
                    height: tight ? 56 : 64,
                    borderRadius: tight ? 28 : 32,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: open ? h.disc : c.sunken,
                    borderWidth: current ? 1.5 : 0,
                    borderColor: h.accent,
                  }}
                >
                  <PokemonSprite id={id} fit={tight ? 42 : 48} maxScale={1.2} centered tint={open ? undefined : c.ink3} style={open ? null : { opacity: 0.35 }} />
                </View>
                <AppText role="caption" tone={current ? 'ink' : open ? 'ink2' : 'ink3'} fit>
                  {open ? entry.line.names[i] : '???'}
                </AppText>
              </View>
            </PressableScale>
          </View>
        )
      })}
    </View>
  )
}

function Fact({ label, value }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <AppText role="hud" tone="ink3">
        {label}
      </AppText>
      <AppText role="bodyStrong" fit>
        {value}
      </AppText>
    </View>
  )
}

function Content({ entry }) {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const { c, h } = useTheme()
  const dex = useGame(selectDex)
  const companion = useGame(selectCompanion)
  const standing = useGame(useShallow(selectStanding))
  const [moveKey, setMoveKey] = useState(0)
  const isPartnerLine = lineKeyOf(standing.partner) === entry.line.key
  const lineNow = lineStanding(standing, entry.line)
  const partnerLine = standing.partner ? getLine(standing.partner.region, standing.partner.index) : null
  const partnerName = partnerLine ? lineStanding(standing, partnerLine).name : null
  const isCompanion = companion === entry.id
  const move = moveFor(entry.type, entry.stage).name
  const habitatH = insets.top + Math.round(height * 0.42)

  useEffect(() => {
    feedback.poke(entry.type, entry.id) // say hello on open
  }, [entry.id, entry.type])

  // Stays on the page: the card itself shows the new state, a toast confirms it.
  const toggleCompanion = () => {
    if (isCompanion) {
      setCompanion(null)
      toast(`${entry.name} went back to the Pokédex`)
    } else {
      setCompanion(entry.id)
      toast(`${entry.name} will join your sessions`)
    }
  }

  // The line stops resting and starts earning: EXP follows the partner, so this is what "switch to it" means.
  const train = () => {
    choosePartner(entry.line.region, entry.line.index)
    toast(`${lineNow.name} is your partner now`)
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Habitat line={entry.line} stage={entry.stage} height={habitatH} topClear={insets.top + 56} attackKey={moveKey}>
        <View style={[styles.header, { top: insets.top + 8 }]}>
          <PressableScale onPress={closeDexEntry} label="Back">
            <View style={[styles.round, { backgroundColor: c.surface }]}>
              <Ionicons name="chevron-back" size={20} color={c.ink} />
            </View>
          </PressableScale>
          <View style={[styles.pill, { backgroundColor: c.surface }]}>
            <AppText role="hud" tone="ink2">
              {dexNumber(entry.id)}
            </AppText>
          </View>
        </View>
      </Habitat>

      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 18, paddingBottom: insets.bottom + 24, gap: 20 }} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <AppText role="title" fit style={{ flexShrink: 1 }}>
              {entry.name}
            </AppText>
            <View style={[styles.chip, { backgroundColor: h.soft }]}>
              <AppText role="label" style={{ color: h.accentInk, textTransform: 'capitalize' }}>
                {entry.type}
              </AppText>
            </View>
          </View>
          <AppText tone="ink2">Tap it to say hi, or watch it use its signature move.</AppText>
        </View>

        <View style={[styles.facts, { borderColor: c.lineStrong }]}>
          <Fact label="Stage" value={entry.special ? formKind(entry.line).short : `${entry.stage + 1} of ${entry.line.stages.length}`} />
          <Fact label="Move" value={move} />
          <Fact label="Role" value={isPartnerLine ? 'Your partner' : isCompanion ? 'Companion' : 'Registered'} />
        </View>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button
            title={`Use ${move}`}
            icon="flash"
            variant="secondary"
            onPress={() => setMoveKey((k) => k + 1)}
            containerStyle={{ flex: 1 }}
          />
        </View>

        <View style={{ gap: 12 }}>
          <SectionLabel>Evolution</SectionLabel>
          <Chain entry={entry} dex={dex} />
        </View>

        <View style={{ gap: 10 }}>
          <SectionLabel>Sessions</SectionLabel>
          <PartnerCard name={lineNow.name} level={lineNow.level} isPartner={isPartnerLine} current={partnerName} onChoose={train} />
          <CompanionCard id={entry.id} name={entry.name} active={isCompanion} partnerName={partnerName} onToggle={toggleCompanion} />
        </View>
      </ScrollView>
    </View>
  )
}

// Full view of one unlocked Pokémon, themed in its own type.
export function DexEntryScreen() {
  const id = useUi((s) => s.dexEntry)
  const entry = species(id)
  if (!entry) return null
  return (
    <ThemeProvider habitat={entry.type}>
      <Content key={entry.id} entry={entry} />
    </ThemeProvider>
  )
}

const styles = StyleSheet.create({
  header: { position: 'absolute', left: GUTTER, right: GUTTER, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', zIndex: 2 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  pill: { height: 32, paddingHorizontal: 12, borderRadius: 16, justifyContent: 'center' },
  chip: { height: 30, paddingHorizontal: 12, borderRadius: 15, justifyContent: 'center' },
  facts: { flexDirection: 'row', gap: 12, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
})
