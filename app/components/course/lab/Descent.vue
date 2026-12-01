<script setup lang="ts">
/**
 * Lab: gradient descent on a one-weight loss L(w). Step with w ← w − η·L′(w) and watch the ball roll,
 * settle, crawl (η too small) or fly off (η too big).
 */
type Shape = 'bowl' | 'bumpy'
const shape = ref<Shape>('bowl')
const lr = ref(0.3)
const start = ref(-2.5)
const path = ref<number[]>([start.value])
let timer: ReturnType<typeof setInterval> | null = null
const running = ref(false)

const LOSSES: Record<Shape, { L: (w: number) => number, dL: (w: number) => number, tex: string }> = {
  bowl: {
    L: w => 0.5 * (w - 2) ** 2,
    dL: w => w - 2,
    tex: String.raw`L(w) = \tfrac12 (w - 2)^2 \qquad L'(w) = w - 2`,
  },
  bumpy: {
    L: w => 0.25 * (w - 2) ** 2 + 0.6 * Math.cos(3 * w),
    dL: w => 0.5 * (w - 2) - 1.8 * Math.sin(3 * w),
    tex: String.raw`L(w) = \tfrac14 (w - 2)^2 + 0.6\cos 3w \qquad L'(w) = \tfrac12 (w - 2) - 1.8 \sin 3w`,
  },
}
const loss = computed(() => LOSSES[shape.value])
const w = computed(() => path.value.at(-1)!)
const diverged = computed(() => !Number.isFinite(w.value) || Math.abs(w.value) > 50)

function step() {
  if (diverged.value) return stop()
  const g = loss.value.dL(w.value)
  path.value = [...path.value, w.value - lr.value * g]
}
function stop() {
  running.value = false
  if (timer) clearInterval(timer)
  timer = null
}
function run() {
  if (running.value) return stop()
  running.value = true
  timer = setInterval(() => {
    step()
    if (path.value.length > 60) stop()
  }, 160)
}
function reset() {
  stop()
  path.value = [start.value]
}
watch([shape, start], reset)
watch(lr, reset)
onBeforeUnmount(stop)

const visible = computed(() => path.value.filter(v => Math.abs(v) < 8).slice(-25))
const last = computed(() => {
  const p = path.value
  if (p.length < 2) return null
  const before = p.at(-2)!
  return { before, grad: loss.value.dL(before), after: p.at(-1)! }
})
</script>

<template>
  <div class="lab">
    <div class="tabs">
      <button type="button" class="btn" :class="{ active: shape === 'bowl' }" @click="shape = 'bowl'">Bowl</button>
      <button type="button" class="btn" :class="{ active: shape === 'bumpy' }" @click="shape = 'bumpy'">Bumpy (local minima)</button>
    </div>
    <CourseTex :expr="loss.tex" block />
    <CoursePlot
      :x-min="-4"
      :x-max="7"
      :y-min="-1"
      :y-max="shape === 'bowl' ? 14 : 10"
      :curves="[{ fn: loss.L, color: '#19a8ff', label: 'L(w)' }]"
      :segments="visible.slice(1).map((v, i) => ({ x1: visible[i]!, y1: loss.L(visible[i]!), x2: v, y2: loss.L(v), color: 'rgba(255,211,107,.6)', dashed: true }))"
      :points="[
        ...visible.slice(0, -1).map(v => ({ x: v, y: loss.L(v), color: 'rgba(255,211,107,.35)', r: 3 })),
        ...(diverged ? [] : [{ x: w, y: loss.L(w), color: '#ffd36b', label: `w = ${w.toFixed(3)}`, r: 8 }]),
      ]"
      x-label="w"
      :height="240"
    />
    <div class="controls">
      <label>learning rate η <b>{{ lr.toFixed(2) }}</b><input v-model.number="lr" type="range" min="0.02" max="2.4" step="0.02"></label>
      <label>start w₀ <b>{{ start.toFixed(1) }}</b><input v-model.number="start" type="range" min="-3.5" max="6.5" step="0.1"></label>
      <div class="buttons">
        <button type="button" class="btn" @click="step">Step</button>
        <button type="button" class="btn primary" @click="run">{{ running ? 'Stop' : 'Run' }}</button>
        <button type="button" class="btn" @click="reset">Reset</button>
      </div>
    </div>
    <CourseTex
      v-if="last && !diverged"
      :expr="String.raw`w \leftarrow w - \eta L'(w) = ${last.before.toFixed(3)} - ${lr.toFixed(2)} \cdot (${last.grad.toFixed(3)}) = ${last.after.toFixed(3)}`"
      block
    />
    <p v-if="diverged" class="warn">💥 Diverged: every step overshoots more than the last. On the bowl, anything above η = 2 does this (2 / curvature, and the curvature is 1).</p>
    <p class="note">Step {{ path.length - 1 }}, loss {{ diverged ? '∞' : loss.L(w).toFixed(4) }}. Try η = 0.05 (slow), 1.0 (one jump), 1.9 (zig-zag) and 2.1 (diverges). On the bumpy curve, the start decides which valley you end up in.</p>
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 6px;
}
.controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  gap: 14px;
  align-items: end;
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
}
.warn {
  color: var(--gold) !important;
}
.note {
  font-size: 13px !important;
  color: var(--text-dim) !important;
}
@media (max-width: 700px) {
  .controls {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
