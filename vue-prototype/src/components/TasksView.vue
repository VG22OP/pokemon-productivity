<script setup>
import { ref, computed } from 'vue'
import { state, addTask, toggleTask, removeTask } from '../store'

const text = ref('')
const open = computed(() => state.tasks.filter((t) => !t.done))
const done = computed(() => state.tasks.filter((t) => t.done))

function add() {
  addTask(text.value)
  text.value = ''
}
</script>

<template>
  <div class="view">
    <h2>Tasks</h2>
    <form class="add" @submit.prevent="add">
      <input v-model="text" placeholder="What are you working on?" maxlength="80" />
      <button class="btn primary" :disabled="!text.trim()">Add</button>
    </form>

    <p v-if="!state.tasks.length" class="empty">Nothing here yet.<br />Add a task. Each one you finish gives your Pokémon +10 XP.</p>

    <ul class="list">
      <li v-for="t in open" :key="t.id" class="card row">
        <button class="check" @click="toggleTask(t)" aria-label="Complete"></button>
        <span>{{ t.title }}</span>
        <button class="x" @click="removeTask(t.id)" aria-label="Delete">×</button>
      </li>
    </ul>

    <template v-if="done.length">
      <h3>Completed</h3>
      <ul class="list">
        <li v-for="t in done" :key="t.id" class="card row done">
          <button class="check on" @click="toggleTask(t)" aria-label="Undo">✓</button>
          <span>{{ t.title }}</span>
          <button class="x" @click="removeTask(t.id)" aria-label="Delete">×</button>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
h2 { margin: 4px 0 0; font-size: 26px; }
h3 { margin: 8px 0 0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
.add { display: flex; gap: 8px; }
.add input {
  flex: 1; min-width: 0; border: 1.5px solid #dfe3ee; background: #fff; border-radius: 12px;
  padding: 12px 14px; font-size: 16px; outline: none;
}
.add input:focus { border-color: var(--accent); }
.list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.row { display: flex; align-items: center; gap: 12px; padding: 12px 14px; }
.row span { flex: 1; word-break: break-word; }
.row.done span { color: var(--muted); text-decoration: line-through; }
.check {
  flex: none; width: 26px; height: 26px; border-radius: 50%; border: 2px solid #c9cfdd; background: none;
  color: #fff; font-weight: 700; line-height: 1;
}
.check:hover { border-color: var(--accent); }
.check.on { background: var(--accent); border-color: var(--accent); }
.x { border: 0; background: none; font-size: 22px; color: #b3b9c8; padding: 0 4px; }
.empty { text-align: center; color: var(--muted); margin-top: 40px; line-height: 1.6; }
</style>
