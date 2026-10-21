import { useState } from 'react'
import { StyleSheet, Switch, View } from 'react-native'
import { usePokemon } from '../hooks/usePokemon'
import { useGameState, resetAll, setSound } from '../store/game'
import { useUi, openChooser } from '../store/ui'
import { XP_PER_LEVEL, MASTER_LEVEL } from '../data/pokemon'
import { useTheme } from '../theme/ThemeContext'
import { radius } from '../theme/tokens'
import { AppText } from '../components/ui/AppText'
import { Button } from '../components/ui/Button'
import { Chip, SectionLabel } from '../components/ui/Chip'
import { ExpBar } from '../components/ui/ExpBar'
import { Reveal } from '../components/ui/Reveal'
import { Screen } from '../components/ui/Screen'
import { Plate } from '../components/pokemon/Plate'
import { EvolutionTrack } from '../components/pokemon/EvolutionTrack'
import { BadgeCase } from '../components/trainer/BadgeCase'
import { RecordGrid, SubjectBars } from '../components/trainer/Record'

function MasteryCard({ name }) {
  const { h } = useTheme()
  return (
    <View style={{ borderRadius: radius.tile, backgroundColor: h.soft, padding: 16, gap: 12 }}>
      <View style={{ gap: 2 }}>
        <AppText role="hud" tone="accent">
          Fully raised
        </AppText>
        <AppText role="bodyStrong">{name} reached Lv{MASTER_LEVEL}. A new partner can join you.</AppText>
      </View>
      <Button title="Choose next partner" icon="add" onPress={openChooser} feedback="select" />
    </View>
  )
}

export function TrainerScreen() {
  const { c, h } = useTheme()
  const state = useGameState()
  const { attackKey, levelKey } = useUi()
  const { line, stage, name, level, xpIntoLevel, streakDays, isMastered } = usePokemon()
  const [confirming, setConfirming] = useState(false)
  const { stats, streak, settings } = state
  const toMastery = Math.max(0, MASTER_LEVEL - level)

  return (
    <Screen>
      <Reveal index={0}>
        <Plate line={line} stage={stage} size={300} attackKey={attackKey} levelKey={levelKey} />
      </Reveal>

      <Reveal index={1} style={{ gap: 12 }}>
        <View style={styles.row}>
          <AppText role="title" fit style={{ flexShrink: 1 }}>
            {name}
          </AppText>
          <Chip label={`Lv${level}`} type={line.type} />
        </View>
        <ExpBar value={xpIntoLevel / XP_PER_LEVEL} />
        <AppText role="caption" tone="ink2">
          {isMastered ? 'Fully raised' : `${XP_PER_LEVEL - xpIntoLevel} EXP to Lv${level + 1} · ${toMastery} levels to full mastery`}
        </AppText>
      </Reveal>

      {isMastered && (
        <Reveal index={2}>
          <MasteryCard name={line.names[2]} />
        </Reveal>
      )}

      <Reveal index={2} style={{ gap: 16 }}>
        <SectionLabel>Evolution</SectionLabel>
        <EvolutionTrack line={line} stage={stage} />
      </Reveal>

      <Reveal index={3} style={{ gap: 12 }}>
        <SectionLabel right={`${Object.keys(state.badges).length}/8`}>Gym badges</SectionLabel>
        <BadgeCase />
      </Reveal>

      <Reveal index={4} style={{ gap: 12 }}>
        <SectionLabel right={`${stats.totalExp} EXP total`}>Record</SectionLabel>
        <RecordGrid
          items={[
            { label: 'Day streak', value: streakDays },
            { label: 'Best streak', value: streak.best },
            { label: 'Focus sessions', value: stats.sessions },
            { label: 'Tasks done', value: stats.tasksDone },
          ]}
        />
      </Reveal>

      <Reveal index={5} style={{ gap: 16 }}>
        <SectionLabel>Study time</SectionLabel>
        <SubjectBars bySubject={stats.bySubject} />
      </Reveal>

      <Reveal index={6} style={{ gap: 8 }}>
        <View style={[styles.row, styles.setting, { borderColor: c.lineStrong }]}>
          <View style={{ flex: 1 }}>
            <AppText role="bodyStrong">Sound</AppText>
            <AppText role="caption" tone="ink2">
              Cries, rewards and evolution music
            </AppText>
          </View>
          <Switch
            value={settings.sound}
            onValueChange={setSound}
            trackColor={{ true: h.accent, false: c.sunken }}
            thumbColor="#FFFFFF"
            ios_backgroundColor={c.sunken}
            accessibilityLabel="Sound"
          />
        </View>

        {confirming ? (
          <View style={{ gap: 12, paddingTop: 8 }}>
            <AppText tone="ink2">This erases every partner, badge and record. It can't be undone.</AppText>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Button title="Keep" variant="secondary" onPress={() => setConfirming(false)} containerStyle={{ flex: 1 }} />
              <Button title="Erase" variant="danger" onPress={resetAll} containerStyle={{ flex: 1 }} />
            </View>
          </View>
        ) : (
          <Button title="Erase all progress" variant="quiet" onPress={() => setConfirming(true)} />
        )}
      </Reveal>
    </Screen>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  setting: { paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
})
