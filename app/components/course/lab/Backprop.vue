<script setup lang="ts">
/**
 * Lab: the real backward pass of one snake move, one layer at a time, from the output back to the input.
 * For the selected layer it shows ∂L/∂a, the activation's slope, δ = ∂L/∂z, the gradient matrix
 * ∂L/∂W = δ aᵀ, and Wᵀδ, which is handed to the layer before.
 */
const { run, explanation } = useCourseReplay()

/** 0 = the output layer, then backwards. */
const stepBack = ref(0)
const layerCount = computed(() => explanation.value?.backward.length ?? 0)
const l = computed(() => layerCount.value - 1 - stepBack.value) // index in explanation.backward
const step = computed(() => explanation.value?.backward[l.value])
const inputs = computed(() => explanation.value?.activations[l.value] ?? [])
const outputs = computed(() => explanation.value?.activations[l.value + 1] ?? [])
const isOutput = computed(() => stepBack.value === 0)
const slopes = computed(() => (isOutput.value ? outputs.value.map(() => 1) : outputs.value.map(a => (a > 0 ? 1 : 0))))
const maxG = computed(() => Math.max(1e-12, ...(step.value?.weightGradients.flat().map(Math.abs) ?? [0])))
const nonZeroRows = computed(() => step.value?.dSums.filter(d => d !== 0).length ?? 0)

const name = (layer: number) => (layer === 0 ? 'the inputs' : layer === (run.value?.sizes.length ?? 1) - 1 ? 'the output layer' : `hidden layer ${layer}`)
const vecMax = (v: number[]) => Math.max(1e-12, ...v.map(Math.abs))
const vcolor = (v: number, max: number) => {
  const t = Math.min(1, Math.abs(v) / max) ** 0.6
  return v >= 0 ? `rgba(255, 140, 60, ${0.06 + 0.94 * t})` : `rgba(140, 120, 255, ${0.06 + 0.94 * t})`
}
const fmt = (v: number) => (Math.abs(v) < 1e-4 && v !== 0 ? v.toExponential(1) : v.toFixed(3))
</script>

<template>
  <div v-if="explanation && step" class="lab">
    <div class="tabs" role="group" aria-label="Backward step">
      <button v-for="s in layerCount" :key="s" type="button" class="btn" :class="{ active: stepBack === s - 1 }" @click="stepBack = s - 1">
        {{ s }} · {{ name(layerCount - s + 1) }}
      </button>
    </div>

    <CourseTex
      v-if="isOutput"
      :expr="String.raw`\frac{\partial L}{\partial \mathbf{q}} = \mathbf{q} - \mathbf{target} = (${explanation.qValues.map((q, i) => (q - explanation!.target[i]!).toFixed(3)).join(',\\;')})`"
      block
    />

    <div class="vectors">
      <div class="vec">
        <p>∂L/∂a <small>{{ isOutput ? 'from the loss' : 'from the layer after (Wᵀδ)' }}</small></p>
        <div class="cells"><span v-for="(v, i) in step.dOutputs" :key="i" :style="{ background: vcolor(v, vecMax(step.dOutputs)) }" :title="fmt(v)" /></div>
      </div>
      <div class="op">⊙</div>
      <div class="vec">
        <p>f′(z) <small>{{ isOutput ? 'linear: always 1' : 'relu: 1 if active, else 0' }}</small></p>
        <div class="cells"><span v-for="(v, i) in slopes" :key="i" :style="{ background: v ? 'rgba(61,255,197,.8)' : 'rgba(255,255,255,.05)' }" :title="String(v)" /></div>
      </div>
      <div class="op">=</div>
      <div class="vec">
        <p>δ = ∂L/∂z <small>{{ nonZeroRows }} of {{ step.dSums.length }} neurons get blame</small></p>
        <div class="cells"><span v-for="(v, i) in step.dSums" :key="i" :style="{ background: vcolor(v, vecMax(step.dSums)) }" :title="fmt(v)" /></div>
      </div>
    </div>

    <p class="label">∂L/∂W = δ · aᵀ <small>({{ step.weightGradients.length }} × {{ step.weightGradients[0]?.length }}: row = neuron, column = input; only rows with δ ≠ 0 and columns with a ≠ 0 light up)</small></p>
    <div class="matrix-wrap">
      <svg :viewBox="`0 0 ${(step.weightGradients[0]?.length ?? 0) * 13 + 4} ${step.weightGradients.length * 13 + 4}`" class="matrix" role="img" aria-label="Weight gradient matrix">
        <g v-for="(row, n) in step.weightGradients" :key="n">
          <rect v-for="(g, i) in row" :key="i" :x="2 + i * 13" :y="2 + n * 13" width="11" height="11" rx="2" :fill="vcolor(g, maxG)">
            <title>∂L/∂W[{{ n + 1 }}][{{ i + 1 }}] = {{ fmt(g) }}  (δ {{ fmt(step.dSums[n]!) }} × input {{ fmt(inputs[i]!) }})</title>
          </rect>
        </g>
      </svg>
    </div>

    <div class="vectors">
      <div class="vec wide">
        <p>Wᵀδ = ∂L/∂(inputs) <small>{{ l > 0 ? `passed back to ${name(l)}` : 'would go to the sensors, but they have no weights: backprop stops here' }}</small></p>
        <div class="cells"><span v-for="(v, i) in step.dInputs" :key="i" :style="{ background: vcolor(v, vecMax(step.dInputs)) }" :title="fmt(v)" /></div>
      </div>
    </div>
    <p class="note">Orange = positive, purple = negative. Hover a cell for its value. A positive gradient means "this weight made the loss bigger: lower it".</p>
  </div>
  <div v-else class="lab"><p>Train a snake first (see "In the replay" above) to fill this lab with real numbers.</p></div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.vectors {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin: 12px 0;
}
.vec p,
.label {
  margin: 0 0 6px !important;
  font-family: var(--mono);
  font-size: 13px !important;
  color: var(--text) !important;
}
small {
  font-family: var(--sans);
  color: var(--text-dim);
  margin-left: 6px;
}
.cells {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  max-width: 340px;
}
.wide .cells {
  max-width: none;
}
.cells span {
  width: 13px;
  height: 22px;
  border-radius: 3px;
  border: 1px solid rgba(255, 255, 255, 0.06);
}
.op {
  font-size: 22px;
  color: var(--text-dim);
}
.matrix-wrap {
  overflow-x: auto;
}
.matrix {
  display: block;
  width: 100%;
  max-width: 520px;
  height: auto;
}
.note {
  font-size: 13px !important;
  color: var(--text-dim) !important;
}
</style>
