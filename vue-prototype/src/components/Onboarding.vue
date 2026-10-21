<script setup>
import { ref, computed } from 'vue'
import { REGIONS, spriteUrl } from '../data'
import { chooseStarter } from '../store'

const regionKey = ref('kanto')
const picked = ref(null)
const region = computed(() => REGIONS.find((r) => r.key === regionKey.value))

function pickRegion(k) {
  regionKey.value = k
  picked.value = null
}
</script>

<template>
  <div class="onb" :data-theme="picked !== null ? region.starters[picked].type : ''">
    <h1>Choose your starter</h1>
    <p class="muted">Your partner grows as you get things done.</p>

    <div class="seg">
      <button v-for="r in REGIONS" :key="r.key" :class="{ on: regionKey === r.key }" @click="pickRegion(r.key)">
        {{ r.name }}
      </button>
    </div>

    <div class="cards">
      <button
        v-for="(s, i) in region.starters"
        :key="s.ids[0]"
        class="card pick"
        :class="[s.type, { on: picked === i }]"
        @click="picked = i"
      >
        <img :src="spriteUrl(s.ids[0])" alt="" />
        <b>{{ s.names[0] }}</b>
        <small>{{ s.type }}</small>
      </button>
    </div>

    <button class="btn primary big" :disabled="picked === null" @click="chooseStarter(regionKey, picked)">
      {{ picked === null ? 'Pick a Pokémon' : `I choose ${region.starters[picked].names[0]}!` }}
    </button>
  </div>
</template>

<style scoped>
.onb { min-height: 100dvh; padding: 36px 20px 28px; display: flex; flex-direction: column; gap: 16px; }
h1 { margin: 0; font-size: 28px; }
.muted { margin: -8px 0 4px; }
.seg { display: flex; background: #e9ecf3; border-radius: 12px; padding: 4px; }
.seg button { flex: 1; border: 0; background: none; padding: 9px; border-radius: 9px; font-weight: 600; color: var(--muted); }
.seg button.on { background: #fff; color: var(--ink); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12); }
.cards { display: grid; gap: 12px; flex: 1; align-content: start; }
.pick {
  display: grid; grid-template-columns: 80px 1fr; align-items: center; column-gap: 14px;
  text-align: left; padding: 12px 16px; border: 2px solid transparent;
}
.pick img { grid-row: span 2; width: 64px; height: 64px; object-fit: contain; justify-self: center; image-rendering: pixelated; }
.pick b { font-size: 18px; align-self: end; }
.pick small { text-transform: capitalize; color: var(--muted); align-self: start; }
.pick.on.fire { border-color: #f26b3a; background: #fff4ee; }
.pick.on.water { border-color: #2f7fe0; background: #eef5ff; }
.pick.on.grass { border-color: #3aa760; background: #eefaf1; }
.big { padding: 16px; font-size: 17px; }
</style>
