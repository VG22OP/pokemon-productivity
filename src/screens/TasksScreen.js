import { useMemo } from 'react'
import { View } from 'react-native'
import { useGame, addTask, toggleTask, removeTask } from '../store/game'
import { XP_TASK, MAX_ACTIVE_TASKS, getLine, levelFor, stageFor } from '../data/pokemon'
import { localDayKey } from '../data/analytics'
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
const selectAddedToday = (s) => (s.daily.day === localDayKey(Date.now()) ? s.daily.tasksAdded ?? 0 : 0)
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

function EmptyState({ name, added }) {
  const { c, h } = useTheme()
  return (
    <View style={{ alignItems: 'center', gap: 16, paddingVertical: 32 }}>
      <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: h.disc, alignItems: 'center', justifyContent: 'center' }}>
        <PokeballIcon size={34} color={c.ink2} />
      </View>
      <View style={{ alignItems: 'center', gap: 6, maxWidth: 280 }}>
        <AppText role="heading">Nothing on your list</AppText>
        <AppText tone="ink2" style={{ textAlign: 'center' }}>
          {added} of {MAX_ACTIVE_TASKS} added today · {name} earns {XP_TASK} EXP for every task done.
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
  const addedToday = useGame(selectAddedToday)
  const subtitle = `Maximum tasks added per day = ${MAX_ACTIVE_TASKS}`

  return (
    <Screen title="Tasks" subtitle={subtitle} keyboard>
      <Reveal index={1}>
        <TaskInput onAdd={addTask} full={addedToday >= MAX_ACTIVE_TASKS} added={addedToday} />
      </Reveal>

      {tasks.length === 0 ? (
        <Reveal index={2}>
          <EmptyState name={name} added={addedToday} />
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
