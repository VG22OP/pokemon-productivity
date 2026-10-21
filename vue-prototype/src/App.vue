<script setup>
import { ref, watchEffect } from 'vue'
import { state, line, toasts } from './store'
import Onboarding from './components/Onboarding.vue'
import FocusView from './components/FocusView.vue'
import TasksView from './components/TasksView.vue'
import PokemonView from './components/PokemonView.vue'
import EvolutionOverlay from './components/EvolutionOverlay.vue'

const tab = ref('focus')
const tabs = [
  { key: 'focus', label: 'Focus' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'pokemon', label: 'Pokémon' },
]

watchEffect(() => {
  document.documentElement.dataset.theme = line.value?.type ?? 'grass'
})
</script>

<template>
  <Onboarding v-if="!state.starter" />

  <template v-else>
    <main>
      <FocusView v-if="tab === 'focus'" />
      <TasksView v-else-if="tab === 'tasks'" />
      <PokemonView v-else />
    </main>

    <nav>
      <button v-for="t in tabs" :key="t.key" :class="{ on: tab === t.key }" @click="tab = t.key">
        <svg v-if="t.key === 'focus'" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></svg>
        <svg v-else-if="t.key === 'tasks'" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M3.5 6l1.5 1.5L7 5M3.5 12l1.5 1.5L7 11M3.5 18l1.5 1.5L7 17" /></svg>
        <svg v-else viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M3 12h6M15 12h6" /><circle cx="12" cy="12" r="3" /></svg>
        <span>{{ t.label }}</span>
      </button>
    </nav>

    <div class="toasts">
      <div v-for="t in toasts" :key="t.id" class="toast">{{ t.text }}</div>
    </div>
    <EvolutionOverlay />
  </template>
</template>
