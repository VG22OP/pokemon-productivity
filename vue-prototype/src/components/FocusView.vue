<script setup>
import { computed } from 'vue'
import { MODES } from '../data'
import {
  state, level, pokemonName, xpIntoLevel, remainingMs, totalMs, streakAlive,
  startTimer, pauseTimer, resetTimer, setMode,
} from '../store'
import PokemonStage from './PokemonStage.vue'

const timeText = computed(() => {
  const s = Math.ceil(remainingMs.value / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
})

const R = 88
const C = 2 * Math.PI * R
const offset = computed(() => C * (remainingMs.value / totalMs.value))
const fresh = computed(() => !state.timer.running && remainingMs.value === totalMs.value)
</script>

<template>
  <div class="view">
    <div class="top">
      <span class="chip">🔥 {{ streakAlive ? state.streak.current : 0 }} day streak</span>
      <span class="chip accent">Lv {{ level }}</span>
    </div>

    <div class="card pad">
      <PokemonStage />
      <div class="name-row">
        <b>{{ pokemonName }}</b>
        <small>{{ xpIntoLevel }} / 50 XP</small>
      </div>
      <div class="bar"><i :style="{ width: (xpIntoLevel / 50) * 100 + '%' }"></i></div>
    </div>

    <div class="modes">
      <button
        v-for="(m, k) in MODES" :key="k"
        :class="{ on: state.timer.mode === k }"
        :disabled="state.timer.running"
        @click="setMode(k)"
      >{{ m.label }}</button>
    </div>

    <div class="ring">
      <svg viewBox="0 0 200 200">
        <circle cx="100" cy="100" :r="R" class="track" />
        <circle cx="100" cy="100" :r="R" class="prog" :stroke-dasharray="C" :stroke-dashoffset="C - offset" />
      </svg>
      <div class="time">{{ timeText }}</div>
    </div>

    <div class="actions">
      <button v-if="!fresh" class="btn ghost" @click="resetTimer">Reset</button>
      <button v-if="!state.timer.running" class="btn primary grow" @click="startTimer">
        {{ fresh ? 'Start' : 'Resume' }}
      </button>
      <button v-else class="btn primary grow" @click="pauseTimer">Pause</button>
    </div>
  </div>
</template>

<style scoped>
.top { display: flex; justify-content: space-between; }
.pad { padding: 8px 16px 16px; }
.name-row { display: flex; justify-content: space-between; align-items: baseline; margin: 6px 0 8px; }
.name-row b { font-size: 18px; }
.name-row small { color: var(--muted); }
.modes { display: flex; gap: 8px; overflow-x: auto; }
.modes button {
  flex: 1 0 auto; border: 0; padding: 9px 12px; border-radius: 99px; font-weight: 600; font-size: 13px;
  background: #e9ecf3; color: var(--muted); white-space: nowrap;
}
.modes button.on { background: var(--accent); color: #fff; }
.modes button:disabled:not(.on) { opacity: 0.5; }
.ring { position: relative; width: 200px; height: 200px; margin: 0 auto; }
.ring svg { transform: rotate(-90deg); width: 100%; height: 100%; }
.track { fill: none; stroke: #e6e9f1; stroke-width: 10; }
.prog { fill: none; stroke: var(--accent); stroke-width: 10; stroke-linecap: round; transition: stroke-dashoffset 0.3s linear; }
.time {
  position: absolute; inset: 0; display: grid; place-items: center;
  font-size: 44px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -1px;
}
.actions { display: flex; gap: 10px; }
.grow { flex: 1; }
</style>
