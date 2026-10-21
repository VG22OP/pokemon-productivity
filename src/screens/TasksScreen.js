import { LayoutAnimation, View } from 'react-native'
import { useGameState, addTask, toggleTask, removeTask } from '../store/game'
import { usePokemon } from '../hooks/usePokemon'
import { XP_TASK } from '../data/pokemon'
import { useTheme } from '../theme/ThemeContext'
import { AppText } from '../components/ui/AppText'
import { SectionLabel } from '../components/ui/Chip'
import { Reveal } from '../components/ui/Reveal'
import { Screen } from '../components/ui/Screen'
import { PokeballIcon } from '../components/ui/PokeballIcon'
import { TaskInput } from '../components/tasks/TaskInput'
import { TaskRow } from '../components/tasks/TaskRow'

const smooth = () => LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'))

function TaskList({ label, tasks }) {
  if (!tasks.length) return null
  const act = (fn) => () => {
    smooth()
    fn()
  }
  return (
    <View style={{ gap: 4 }}>
      <SectionLabel right={String(tasks.length)}>{label}</SectionLabel>
      <View>
        {tasks.map((t, i) => (
          <TaskRow key={t.id} task={t} last={i === tasks.length - 1} onToggle={act(() => toggleTask(t.id))} onRemove={act(() => removeTask(t.id))} />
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
          Add a chapter, a mock test or a revision block. {name} gains {XP_TASK} EXP for each one you finish.
        </AppText>
      </View>
    </View>
  )
}

export function TasksScreen() {
  const { tasks } = useGameState()
  const { name } = usePokemon()
  const open = tasks.filter((t) => !t.done)
  const done = tasks.filter((t) => t.done)

  return (
    <Screen
      title="Tasks"
      subtitle={open.length ? `${open.length} to go · ${XP_TASK} EXP each` : `${XP_TASK} EXP for every task you finish`}
      keyboard
    >
      <Reveal index={1}>
        <TaskInput
          onAdd={(text, subject) => {
            smooth()
            addTask(text, subject)
          }}
        />
      </Reveal>

      {tasks.length === 0 ? (
        <Reveal index={2}>
          <EmptyState name={name} />
        </Reveal>
      ) : (
        <Reveal index={2} style={{ gap: 24 }}>
          <TaskList label="To do" tasks={open} />
          <TaskList label="Done" tasks={done} />
        </Reveal>
      )}
    </Screen>
  )
}
