<script setup lang="ts">
import { DEFAULT_DQN_OPTIONS } from '../../../../layers/neural/app/composables/useDQNAgent'

/** Lab: the exploration schedule εₙ = max(ε_min, ε₀ · dⁿ), with the snake agent's own defaults to start from. */
const decay = ref(DEFAULT_DQN_OPTIONS.epsilonDecay)
const floor = ref(DEFAULT_DQN_OPTIONS.epsilonEnd)
const start = DEFAULT_DQN_OPTIONS.epsilonStart

const epsilon = (n: number) => Math.max(floor.value, start * decay.value ** n)
/** First episode where ε drops below 5%. */
const below5 = computed(() => {
  for (let n = 0; n < 5000; n++) if (epsilon(n) < 0.05) return n
  return null
})
</script>

<template>
  <div class="lab">
    <CourseTex :expr="String.raw`\varepsilon_n = \max\bigl(\varepsilon_{\min},\; \varepsilon_0 \cdot d^{\,n}\bigr) = \max\bigl(${floor.toFixed(2)},\; ${start} \cdot ${decay.toFixed(3)}^{\,n}\bigr)`" block />
    <CoursePlot
      :x-min="0"
      :x-max="400"
      :y-min="0"
      :y-max="1.05"
      :curves="[{ fn: epsilon, color: '#ffd36b', label: 'ε (chance of a random move)' }]"
      :points="below5 !== null && below5 <= 400 ? [{ x: below5, y: epsilon(below5), color: '#3dffc5', label: `< 5% after ${below5} games` }] : []"
      x-label="episode n"
      :height="200"
    />
    <div class="controls">
      <label>decay d per episode <b>{{ decay.toFixed(3) }}</b><input v-model.number="decay" type="range" min="0.95" max="0.999" step="0.001"></label>
      <label>floor ε<sub>min</sub> <b>{{ floor.toFixed(2) }}</b><input v-model.number="floor" type="range" min="0" max="0.3" step="0.01"></label>
    </div>
    <p class="note">The snake agent uses d = {{ DEFAULT_DQN_OPTIONS.epsilonDecay }} and ε<sub>min</sub> = {{ DEFAULT_DQN_OPTIONS.epsilonEnd }}. Decay too fast and it stops exploring before it has found the apples; too slow and it wastes hundreds of games playing randomly.</p>
  </div>
</template>

<style scoped>
.controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14px;
}
label {
  display: grid;
  gap: 4px;
}
b {
  font-family: var(--mono);
  color: var(--text);
}
.note {
  font-size: 13px !important;
  color: var(--text-dim) !important;
}
</style>
