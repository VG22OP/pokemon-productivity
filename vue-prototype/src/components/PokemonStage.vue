<script setup>
import { ref, watch, computed } from 'vue'
import { line, stage, attackKey } from '../store'
import { spriteUrl, MOVES } from '../data'

const props = defineProps({ small: Boolean })

const attacking = ref(false)
let timer
watch(attackKey, () => {
  attacking.value = false
  clearTimeout(timer)
  requestAnimationFrame(() => {
    attacking.value = true
    timer = setTimeout(() => (attacking.value = false), 2400)
  })
})

const src = computed(() => (line.value ? spriteUrl(line.value.ids[stage.value]) : ''))
const move = computed(() => (line.value ? MOVES[line.value.type][stage.value] : ''))
</script>

<template>
  <div class="stage" :class="[small ? 'small' : '', line?.type]">
    <div class="floor"></div>
    <img v-if="src" :src="src" class="mon" :class="{ attacking }" alt="" draggable="false" />
    <div v-if="attacking" class="fx" :class="[line.type, 'lv' + stage]">
      <span class="beam"></span>
      <span v-for="n in 10" :key="n" class="p" :style="{ '--i': n }"></span>
    </div>
    <div v-if="attacking" class="move">{{ move }}!</div>
  </div>
</template>

<style scoped>
.stage {
  position: relative;
  height: 210px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: var(--radius);
  background: radial-gradient(120% 90% at 50% 100%, var(--accent-soft), transparent 70%);
}
.stage.small { height: 170px; }
.floor {
  position: absolute;
  bottom: 28px;
  width: 140px;
  height: 22px;
  border-radius: 50%;
  background: rgba(20, 30, 50, 0.12);
  filter: blur(3px);
}
.mon {
  position: relative;
  max-height: 150px;
  max-width: 150px;
  image-rendering: pixelated;
  transform: scale(1.5);
  transform-origin: bottom center;
  margin-top: 40px;
  animation: breathe 3s ease-in-out infinite;
  user-select: none;
}
.small .mon { max-height: 120px; transform: scale(1.35); }
.mon.attacking { animation: lunge 0.5s ease-in-out 2; }

@keyframes breathe {
  0%, 100% { transform: scale(1.5) translateY(0); }
  50% { transform: scale(1.5, 1.45) translateY(-2px); }
}
@keyframes lunge {
  50% { transform: scale(1.6) translateX(-8px); }
}

.move {
  position: absolute;
  top: 10px;
  padding: 4px 12px;
  border-radius: 99px;
  background: var(--accent);
  color: #fff;
  font-weight: 700;
  font-size: 13px;
  animation: pop 0.35s ease-out;
}
@keyframes pop { from { transform: scale(0.4); opacity: 0; } }

/* ---- attack effects ---- */
.fx { position: absolute; inset: 0; pointer-events: none; }
.beam {
  position: absolute;
  left: 56%;
  top: 46%;
  height: 26px;
  width: 0;
  border-radius: 99px;
  transform-origin: left center;
  animation: shoot 1.6s ease-out forwards;
}
.fx.lv1 .beam { height: 34px; }
.fx.lv2 .beam { height: 46px; margin-top: -8px; }
@keyframes shoot {
  0% { width: 0; opacity: 0; }
  15% { opacity: 1; }
  70% { width: 62%; opacity: 1; }
  100% { width: 62%; opacity: 0; }
}
.fx.fire .beam {
  background: linear-gradient(90deg, #fff6b0, #ffc23a 35%, #f2602a 75%, transparent);
  filter: blur(1px);
  box-shadow: 0 0 22px 6px rgba(255, 140, 40, 0.6);
}
.fx.water .beam {
  background: linear-gradient(90deg, #ffffff, #8ec9ff 40%, #3b8fe8 80%, transparent);
  box-shadow: 0 0 18px 4px rgba(80, 150, 255, 0.5);
}
.fx.grass .beam { display: none; }

.p {
  position: absolute;
  left: 58%;
  top: 52%;
  width: 10px;
  height: 10px;
  opacity: 0;
  animation: fly 1.5s ease-out calc(var(--i) * 0.07s) forwards;
}
.fx.fire .p { border-radius: 50%; background: #ffb13a; box-shadow: 0 0 8px #ff6a1c; }
.fx.water .p { border-radius: 50%; background: #fff; border: 2px solid #6fb4ff; }
.fx.grass .p {
  width: 16px; height: 9px;
  border-radius: 100% 0 100% 0;
  background: #4cc26e;
}
@keyframes fly {
  0% { opacity: 0; transform: translate(0, 0) scale(0.6) rotate(0); }
  15% { opacity: 1; }
  100% {
    opacity: 0;
    transform: translate(calc(40px + var(--i) * 12px), calc((var(--i) - 5) * 8px)) scale(1.1) rotate(300deg);
  }
}
</style>
