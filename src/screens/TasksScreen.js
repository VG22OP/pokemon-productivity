import { useMemo } from 'react'
import { View } from 'react-native'
import { useGame, addTask, toggleTask, removeTask } from '../store/game'
import { XP_TASK, getLine, levelFor, stageFor } from '../data/pokemon'
import { useTheme } from '../theme/ThemeContext'
import { AppText } from '../components/ui/AppText'
import { SectionLabel } from '../components/ui/SectionLabel'
import { Reveal } from '../components/ui/Reveal'
import { Screen } from '../components/ui/Screen'
import { PokeballIcon } from '../components/ui/PokeballIcon'
import { TaskInput } from '../components/tasks/TaskInput'
import { TaskRow } from '../components/tasks/TaskRow'

// Narrow subscriptions: this screen re-renders when the task list changes, not on every
// EXP, streak or timer update elsewhere in the store.
const selectTasks = (s) => s.tasks
const selectPartnerName = (s) => {
  if (!s.partner) return ''
  const line = getLine(s.partner.region, s.partner.index)
  return line.names[stageFor(levelFor(s.partner.xp), line)]
}

function TaskList({ label, tasks }) {
  if (!tasks.length) return null
  return (
    <View style={{ gap: 4 }}>
      <SectionLabel right={String(tasks.length)}>{label}</SectionLabel>
      <View>
        {tasks.map((t, i) => (
          <TaskRow key={t.id} task={t} last={i === tasks.length - 1} onToggle={toggleTask} onRemove={removeTask} />
        ))}
      </View>
    </View>
  )
}

function EmptyState({ name }) {
  const { c, h } = useTheme()
  return (
    <View style={{ alignItems: 'center', gap: 16, paddingVertical: 32 }}>
      <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: h.disc, alignItems: 'center', justifyContent: 'center' }}>
        <PokeballIcon size={34} color={c.ink2} />
      </View>
      <View style={{ alignItems: 'center', gap: 6, maxWidth: 280 }}>
        <AppText role="heading">Nothing on your list</AppText>
        <AppText tone="ink2" style={{ textAlign: 'center' }}>
          Add what you want to get done today. {name} gains {XP_TASK} EXP for each one you finish.
        </AppText>
      </View>
    </View>
  )
}

export function TasksScreen() {
  const tasks = useGame(selectTasks)
  const name = useGame(selectPartnerName)
  const open = useMemo(() => tasks.filter((t) => !t.done), [tasks])
  const done = useMemo(() => tasks.filter((t) => t.done), [tasks])

  return (
    <Screen title="Tasks" subtitle={open.length ? `${open.length} to go · ${XP_TASK} EXP each` : `${XP_TASK} EXP for every task you finish`} keyboard>
      <Reveal index={1}>
        <TaskInput onAdd={addTask} />
      </Reveal>

      {tasks.length === 0 ? (
        <Reveal index={2}>
          <EmptyState name={name} />
        </Reveal>
      ) : (
        <View style={{ gap: 24 }}>
          <TaskList label="To do" tasks={open} />
          <TaskList label="Done" tasks={done} />
        </View>
      )}
    </Screen>
  )
}
