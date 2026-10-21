<script setup>
import { ref } from 'vue'
import { EVOLVE_LEVELS, spriteUrl } from '../data'
import { state, line, level, stage, pokemonName, xpIntoLevel, streakAlive, resetAll } from '../store'
import PokemonStage from './PokemonStage.vue'

const confirming = ref(false)
const doneTasks = () => state.tasks.filter((t) => t.done).length

function reset() {
  resetAll()
  confirming.value = false
}
</script>

<template>
  <div class="view">
    <div class="card pad">
      <PokemonStage />
      <h2>{{ pokemonName }}</h2>
      <p class="sub">Level {{ level }} · {{ line.type }} type</p>
      <div class="bar"><i :style="{ width: (xpIntoLevel / 50) * 100 + '%' }"></i></div>
      <small class="muted">{{ 50 - xpIntoLevel }} XP to level {{ level + 1 }}</small>
    </div>

    <div class="card pad">
      <h3>Evolution</h3>
      <div class="evo">
        <template v-for="(id, i) in line.ids" :key="id">
          <div class="step" :class="{ now: i === stage, locked: i > stage }">
            <img :src="spriteUrl(id)" alt="" />
            <b>{{ i > stage ? '???' : line.names[i] }}</b>
            <small>{{ i === 0 ? 'Lv 1' : 'Lv ' + EVOLVE_LEVELS[i - 1] }}</small>
          </div>
          <span v-if="i < 2" class="arrow">›</span>
        </template>
      </div>
    </div>

    <div class="stats">
      <div class="card stat"><b>{{ streakAlive ? state.streak.current : 0 }}</b><small>Day streak</small></div>
      <div class="card stat"><b>{{ state.streak.best }}</b><small>Best streak</small></div>
      <div class="card stat"><b>{{ state.sessions }}</b><small>Focus sessions</small></div>
      <div class="card stat"><b>{{ doneTasks() }}</b><small>Tasks done</small></div>
    </div>

    <div class="reset">
      <button v-if="!confirming" class="link" @click="confirming = true">Start over with a new starter</button>
      <template v-else>
        <span>This erases all progress.</span>
        <button class="btn ghost" @click="confirming = false">Cancel</button>
        <button class="btn danger" @click="reset">Erase</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.pad { padding: 8px 16px 16px; }
h2 { margin: 6px 0 0; font-size: 24px; }
h3 { margin: 8px 0 12px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
.sub { margin: 2px 0 12px; color: var(--muted); text-transform: capitalize; }
.muted { color: var(--muted); display: block; margin-top: 6px; }
.evo { display: flex; align-items: center; justify-content: space-between; }
.step { display: grid; justify-items: center; gap: 2px; width: 30%; text-align: center; }
.step img { height: 64px; max-width: 80px; object-fit: contain; image-rendering: pixelated; }
.step.locked img { filter: brightness(0) opacity(0.25); }
.step.now b { color: var(--accent); }
.step small { color: var(--muted); }
.step b { font-size: 13px; }
.arrow { font-size: 26px; color: #c3c9d8; }
.stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.stat { padding: 14px; display: grid; }
.stat b { font-size: 26px; }
.stat small { color: var(--muted); }
.reset { display: flex; gap: 8px; align-items: center; justify-content: center; margin-top: 8px; font-size: 14px; flex-wrap: wrap; }
.link { border: 0; background: none; color: var(--muted); text-decoration: underline; }
</style>
