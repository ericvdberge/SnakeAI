<script setup lang="ts">
import { useRandom } from '../../../../layers/neural/app/composables/useRandom'

/**
 * Lab: Q-learning with a table instead of a network, in a corridor of 7 cells.
 * The agent starts on the left; the apple (+10) is on the right; every step costs 0.1.
 * Watch the value of the apple flow backwards, one cell per episode, through the Bellman update.
 */
const CELLS = 7
const APPLE = CELLS - 1
const ACTIONS = ['←', '→'] as const

const gamma = ref(0.9)
const alpha = ref(0.5)
const epsilon = ref(0.2)
const Q = ref<number[][]>(fresh())
const position = ref(0)
const episodes = ref(0)
const steps = ref(0)
const lastUpdate = ref<{ s: number, a: number, r: number, next: number, before: number, target: number, after: number } | null>(null)
const autoplay = ref(false)
let random = useRandom(7)
let timer: ReturnType<typeof setInterval> | null = null

function fresh() {
  return Array.from({ length: CELLS }, () => [0, 0])
}
const best = (s: number) => Math.max(...Q.value[s]!)

/** One move with ε-greedy, then the Q-learning update for that move. */
function step() {
  const s = position.value
  const q = Q.value[s]!
  const explore = random() < epsilon.value || q[0] === q[1]
  const a = explore ? Math.floor(random() * 2) : (q[1]! > q[0]! ? 1 : 0)
  const next = Math.max(0, Math.min(APPLE, s + (a === 1 ? 1 : -1)))
  const done = next === APPLE
  const r = done ? 10 : -0.1

  // Q(s,a) ← Q(s,a) + α · (r + γ · max Q(s′) − Q(s,a))
  const target = r + (done ? 0 : gamma.value * best(next))
  const before = q[a]!
  const after = before + alpha.value * (target - before)
  Q.value[s]![a] = after
  Q.value = [...Q.value]
  lastUpdate.value = { s, a, r, next, before, target, after }
  steps.value++

  if (done) {
    episodes.value++
    position.value = 0
  }
  else {
    position.value = next
  }
}

function playEpisode() {
  stopAuto()
  autoplay.value = true
  const startEpisodes = episodes.value
  timer = setInterval(() => {
    step()
    if (episodes.value > startEpisodes || steps.value > 5000) stopAuto()
  }, 140)
}
function fastEpisodes(count: number) {
  stopAuto()
  const target = episodes.value + count
  let guard = 0
  while (episodes.value < target && guard++ < 20000) step()
}
function stopAuto() {
  autoplay.value = false
  if (timer) clearInterval(timer)
  timer = null
}
function reset() {
  stopAuto()
  Q.value = fresh()
  position.value = 0
  episodes.value = 0
  steps.value = 0
  lastUpdate.value = null
  random = useRandom(7)
}
onBeforeUnmount(stopAuto)

const maxAbs = computed(() => Math.max(1, ...Q.value.flat().map(Math.abs)))
const shade = (v: number) => (v >= 0 ? `rgba(61, 255, 197, ${0.08 + 0.7 * (v / maxAbs.value)})` : `rgba(255, 77, 122, ${0.08 + 0.7 * (-v / maxAbs.value)})`)
</script>

<template>
  <div class="lab">
    <div class="corridor">
      <div v-for="s in CELLS" :key="s" class="cell" :class="{ here: position === s - 1, apple: s - 1 === APPLE, updated: lastUpdate?.s === s - 1 }">
        <span v-if="s - 1 === APPLE" class="icon">🍎</span>
        <span v-else-if="position === s - 1" class="icon snake">●</span>
        <span class="s">s{{ s - 1 }}</span>
        <div v-if="s - 1 !== APPLE" class="qs">
          <span v-for="(v, a) in Q[s - 1]" :key="a" :style="{ background: shade(v) }" :class="{ best: v === best(s - 1) && v !== 0 }">
            {{ ACTIONS[a] }} {{ v.toFixed(2) }}
          </span>
        </div>
      </div>
    </div>

    <div class="controls">
      <label>γ <b>{{ gamma.toFixed(2) }}</b><input v-model.number="gamma" type="range" min="0" max="0.99" step="0.01"></label>
      <label>α <b>{{ alpha.toFixed(2) }}</b><input v-model.number="alpha" type="range" min="0.05" max="1" step="0.05"></label>
      <label>ε <b>{{ epsilon.toFixed(2) }}</b><input v-model.number="epsilon" type="range" min="0" max="1" step="0.05"></label>
    </div>
    <div class="buttons">
      <button type="button" class="btn" :disabled="autoplay" @click="step">1 step</button>
      <button type="button" class="btn primary" :disabled="autoplay" @click="playEpisode">Play 1 episode</button>
      <button type="button" class="btn" :disabled="autoplay" @click="fastEpisodes(50)">+50 episodes</button>
      <button type="button" class="btn" @click="reset">Reset</button>
      <span class="count">episodes {{ episodes }} · steps {{ steps }}</span>
    </div>

    <CourseTex
      v-if="lastUpdate"
      :expr="String.raw`Q(s_{${lastUpdate.s}}, ${lastUpdate.a ? '\\rightarrow' : '\\leftarrow'}) \leftarrow ${lastUpdate.before.toFixed(2)} + ${alpha.toFixed(2)}\bigl(\underbrace{${lastUpdate.r} + ${gamma.toFixed(2)} \cdot ${lastUpdate.next === APPLE ? '0' : best(lastUpdate.next).toFixed(2)}}_{\text{target } ${lastUpdate.target.toFixed(2)}} - ${lastUpdate.before.toFixed(2)}\bigr) = ${lastUpdate.after.toFixed(2)}`"
      block
    />
    <p class="note">
      Play a few episodes one by one: the first only updates the cell next to the apple. Each episode the value spreads one cell further left,
      shrinking by γ per cell. After +50 episodes every → is worth more than ←: the agent knows the way without ever being told.
    </p>
  </div>
</template>

<style scoped>
.corridor {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}
.cell {
  position: relative;
  min-height: 118px;
  padding: 8px 6px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.02);
  display: grid;
  align-content: start;
  justify-items: center;
  gap: 6px;
  transition: box-shadow 0.2s, border-color 0.2s;
}
.cell.here {
  border-color: rgba(61, 255, 197, 0.7);
  box-shadow: 0 0 18px rgba(61, 255, 197, 0.25);
}
.cell.updated {
  box-shadow: inset 0 0 0 2px rgba(255, 211, 107, 0.7);
}
.icon {
  font-size: 22px;
  line-height: 1;
  height: 22px;
}
.snake {
  color: var(--accent);
  text-shadow: 0 0 12px var(--accent);
}
.s {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--text-dim);
}
.qs {
  display: grid;
  gap: 3px;
  width: 100%;
}
.qs span {
  font-family: var(--mono);
  font-size: 11px;
  text-align: center;
  padding: 2px 0;
  border-radius: 5px;
  transition: background 0.3s;
}
.qs .best {
  outline: 1px solid var(--accent);
}
.controls {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 14px;
}
label {
  display: grid;
  gap: 4px;
}
b {
  font-family: var(--mono);
  color: var(--text);
}
.buttons {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  align-items: center;
  margin-top: 12px;
}
.count {
  font-family: var(--mono);
  font-size: 13px;
  color: var(--text-dim);
}
.note {
  font-size: 13px !important;
  color: var(--text-dim) !important;
}
@media (max-width: 640px) {
  .corridor {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
