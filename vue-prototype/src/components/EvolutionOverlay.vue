<script setup>
import { ref, watch, onUnmounted } from 'vue'
import { line, evolving } from '../store'
import { spriteUrl } from '../data'

const phase = ref('evolving') // evolving -> done
const showNew = ref(false)
let iv, to

watch(
  evolving,
  (e) => {
    clearInterval(iv)
    clearTimeout(to)
    if (!e) return
    phase.value = 'evolving'
    showNew.value = false
    let n = 0
    iv = setInterval(() => {
      showNew.value = !showNew.value
      n++
    }, 320)
    to = setTimeout(() => {
      clearInterval(iv)
      showNew.value = true
      phase.value = 'done'
    }, 3600)
  },
  { immediate: true },
)

onUnmounted(() => {
  clearInterval(iv)
  clearTimeout(to)
})
</script>

<template>
  <div v-if="evolving" class="ov">
    <p class="msg">
      <template v-if="phase === 'evolving'">What? {{ line.names[evolving.from] }} is evolving!</template>
      <template v-else>Congratulations!<br />{{ line.names[evolving.from] }} evolved into {{ line.names[evolving.to] }}!</template>
    </p>
    <div class="sprite" :class="{ glow: phase === 'evolving' }">
      <img
        :src="spriteUrl(line.ids[showNew ? evolving.to : evolving.from])"
        :class="{ white: phase === 'evolving' }"
        alt=""
      />
    </div>
    <button v-if="phase === 'done'" class="btn primary" @click="evolving = null">Continue</button>
  </div>
</template>

<style scoped>
.ov {
  position: fixed; inset: 0; z-index: 50; background: #0e1424; color: #fff;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px; padding: 24px;
}
.msg { font-size: 20px; text-align: center; line-height: 1.5; margin: 0; max-width: 300px; font-weight: 600; }
.sprite { width: 220px; height: 220px; display: grid; place-items: center; border-radius: 50%; }
.sprite.glow { animation: pulse 0.8s ease-in-out infinite; }
.sprite img { max-height: 190px; max-width: 190px; transform: scale(1.6); image-rendering: pixelated; }
.sprite img.white { filter: brightness(0) invert(1); }
@keyframes pulse {
  0%, 100% { box-shadow: 0 0 30px 10px rgba(255, 255, 255, 0.25); }
  50% { box-shadow: 0 0 70px 30px rgba(255, 255, 255, 0.55); }
}
</style>
