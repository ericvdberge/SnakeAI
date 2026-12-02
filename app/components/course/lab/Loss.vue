<script setup lang="ts">
/** Lab: squared error and cross-entropy, with their slopes (gradients) drawn as tangent lines. */
const target = ref(2)
const output = ref(-0.5)
const mse = (y: number) => 0.5 * (y - target.value) ** 2
const mseSlope = computed(() => output.value - target.value)

const p = ref(0.3)
const cce = (q: number) => -Math.log(Math.max(1e-7, q))
const cceSlope = computed(() => -1 / Math.max(1e-7, p.value))

/** A short tangent line through (x0, f(x0)) with the given slope. */
function tangent(x0: number, y0: number, slope: number, half: number) {
  return { x1: x0 - half, y1: y0 - slope * half, x2: x0 + half, y2: y0 + slope * half, color: '#ff9df8', dashed: true }
}
</script>

<template>
  <div class="lab two">
    <div>
      <h4>Squared error</h4>
      <CourseTex :expr="String.raw`L = \tfrac12 (y - t)^2 = ${mse(output).toFixed(3)} \qquad \frac{\partial L}{\partial y} = y - t = ${mseSlope.toFixed(2)}`" block />
      <CoursePlot
        :x-min="-4"
        :x-max="6"
        :y-min="-1"
        :y-max="12"
        :curves="[{ fn: mse, color: '#19a8ff', label: 'L(y)' }]"
        :segments="[tangent(output, mse(output), mseSlope, 1.2)]"
        :points="[{ x: output, y: mse(output), color: '#ffd36b', label: 'y' }, { x: target, y: 0, color: '#3dffc5', label: 't', r: 5 }]"
        x-label="output y"
        :height="190"
      />
      <label>target t <b>{{ target.toFixed(1) }}</b><input v-model.number="target" type="range" min="-2" max="4" step="0.1"></label>
      <label>output y <b>{{ output.toFixed(1) }}</b><input v-model.number="output" type="range" min="-4" max="6" step="0.1"></label>
      <p class="note">The slope points <em>uphill</em>. Gradient descent goes the other way: towards t.</p>
    </div>
    <div>
      <h4>Cross-entropy (for one class)</h4>
      <CourseTex :expr="String.raw`L = -\ln p = ${cce(p).toFixed(3)} \qquad \frac{\partial L}{\partial p} = -\frac{1}{p} = ${cceSlope.toFixed(2)}`" block />
      <CoursePlot
        :x-min="0"
        :x-max="1"
        :y-min="0"
        :y-max="5"
        :curves="[{ fn: cce, color: '#19a8ff', label: '−ln p' }]"
        :segments="[tangent(p, cce(p), cceSlope, 0.08)]"
        :points="[{ x: p, y: cce(p), color: '#ffd36b', label: 'p' }]"
        x-label="probability of the right class p"
        :height="190"
      />
      <label>p <b>{{ p.toFixed(2) }}</b><input v-model.number="p" type="range" min="0.01" max="1" step="0.01"></label>
      <p class="note">Confidently wrong (p near 0) is punished hardest, and the slope is steepest there too.</p>
    </div>
  </div>
</template>

<style scoped>
.two {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 24px;
}
h4 {
  margin: 0 0 4px;
  font-size: 15px;
}
label {
  display: grid;
  gap: 4px;
  margin-top: 6px;
}
b {
  font-family: var(--mono);
  color: var(--text);
}
.note {
  margin: 8px 0 0 !important;
  font-size: 13px !important;
  color: var(--text-dim) !important;
}
@media (max-width: 760px) {
  .two {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
