<script setup lang="ts">
/**
 * Lab: one layer of the snake network as a matrix. Pick a layer and a neuron: its row of W,
 * multiplied with the input vector, plus its bias, gives z; the activation gives a.
 */
const { run, explanation } = useCourseReplay()

const layer = ref(0) // weight matrix index (0 = inputs → hidden 1)
const neuron = ref(0)

const W = computed(() => run.value?.weights[layer.value] ?? [])
const b = computed(() => run.value?.biases[layer.value] ?? [])
const x = computed(() => explanation.value?.activations[layer.value] ?? [])
const a = computed(() => explanation.value?.activations[layer.value + 1] ?? [])
const z = computed(() => W.value.map((row, n) => row.reduce((s, w, i) => s + w * x.value[i]!, b.value[n]!)))
const maxW = computed(() => Math.max(1e-6, ...W.value.flat().map(Math.abs)))
const isOutput = computed(() => run.value ? layer.value === run.value.weights.length - 1 : false)

watch(layer, () => {
  // start at the most active neuron of the new layer
  const values = a.value
  neuron.value = values.length ? values.indexOf(Math.max(...values)) : 0
}, { immediate: true })

const color = (w: number) => {
  const t = Math.min(1, Math.abs(w) / maxW.value) ** 0.7
  return w >= 0 ? `rgba(25, 168, 255, ${0.08 + 0.92 * t})` : `rgba(255, 42, 160, ${0.08 + 0.92 * t})`
}
const inputLabel = (i: number) => (layer.value === 0 ? run.value?.observationLabels[i] ?? `x${i + 1}` : `h${layer.value}.${i + 1}`)

const rowTex = computed(() => {
  const n = neuron.value
  const row = W.value[n] ?? []
  const used = row.map((w, i) => ({ w, xi: x.value[i]!, i })).filter(t => t.xi !== 0)
  const shown = used.slice(0, 5).map(t => `(${t.w.toFixed(2)})(${t.xi.toFixed(2)})`).join(' + ')
  const more = used.length > 5 ? String.raw` + \dots` : ''
  return String.raw`z_{${n + 1}} = \mathbf{w}_{${n + 1}} \cdot \mathbf{x} + b_{${n + 1}} = ${shown || '0'}${more} + (${(b.value[n] ?? 0).toFixed(2)}) = ${(z.value[n] ?? 0).toFixed(3)}`
})
const cell = 14
</script>

<template>
  <div v-if="run && explanation" class="lab">
    <div class="tabs" role="group" aria-label="Layer">
      <button v-for="(m, l) in run.weights" :key="l" type="button" class="btn" :class="{ active: layer === l }" @click="layer = l">
        W<sup>({{ l + 1 }})</sup> · {{ m[0]!.length }} → {{ m.length }}
      </button>
    </div>
    <p class="shape">
      <CourseTex :expr="String.raw`W^{(${layer + 1})} \in \mathbb{R}^{${W.length} \times ${W[0]?.length ?? 0}},\; \mathbf{x} \in \mathbb{R}^{${x.length}},\; \mathbf{z} = W\mathbf{x} + \mathbf{b} \in \mathbb{R}^{${W.length}}`" />
      <span class="hint">Click a row (a neuron) to see its sum.</span>
    </p>
    <div class="matrix-wrap">
      <svg :viewBox="`0 0 ${(W[0]?.length ?? 0) * cell + 230} ${W.length * cell + 40}`" class="matrix" role="img" aria-label="Weight matrix, inputs and outputs">
        <!-- input vector x, written across the top -->
        <g v-for="(xi, i) in x" :key="`x${i}`">
          <rect :x="i * cell" :y="0" :width="cell - 2" :height="cell - 2" rx="2" :fill="`rgba(125, 255, 192, ${0.08 + 0.9 * Math.min(1, Math.abs(xi))})`" />
          <title>{{ inputLabel(i) }} = {{ xi.toFixed(3) }}</title>
        </g>
        <text :x="(x.length) * cell + 6" y="11" class="lbl">x (inputs)</text>
        <!-- the matrix W: one row per neuron -->
        <g v-for="(row, n) in W" :key="`r${n}`" class="row" :class="{ sel: n === neuron }" @click="neuron = n">
          <rect :x="-2" :y="22 + n * cell - 1" :width="row.length * cell + 2" :height="cell" fill="transparent" class="hit" />
          <rect v-for="(w, i) in row" :key="i" :x="i * cell" :y="22 + n * cell" :width="cell - 2" :height="cell - 2" rx="2" :fill="color(w)">
            <title>W[{{ n + 1 }}][{{ i + 1 }}] = {{ w.toFixed(3) }}</title>
          </rect>
          <!-- z and a for this neuron -->
          <rect :x="row.length * cell + 12" :y="22 + n * cell + 2" :width="Math.min(90, Math.abs(z[n]!) * 30)" :height="cell - 6" :fill="z[n]! >= 0 ? '#19a8ff' : '#ff2aa0'" rx="2" />
          <rect :x="row.length * cell + 120" :y="22 + n * cell + 2" :width="Math.min(90, Math.abs(a[n]!) * 30)" :height="cell - 6" :fill="n === explanation.action && isOutput ? '#ffd36b' : '#3dffc5'" rx="2" />
        </g>
        <text :x="(W[0]?.length ?? 0) * cell + 12" :y="W.length * cell + 36" class="lbl">z = Wx + b</text>
        <text :x="(W[0]?.length ?? 0) * cell + 120" :y="W.length * cell + 36" class="lbl">a = {{ isOutput ? 'z (linear)' : 'relu(z)' }}</text>
      </svg>
    </div>
    <CourseTex :expr="rowTex" block />
    <p class="result">
      Neuron {{ neuron + 1 }}: z = <b>{{ z[neuron]?.toFixed(3) }}</b> → a = <b>{{ a[neuron]?.toFixed(3) }}</b>
      <template v-if="!isOutput && (z[neuron] ?? 0) <= 0"> (relu turned it off)</template>
      <template v-if="isOutput"> · the Q-value of <b>{{ run.actionLabels[neuron] }}</b></template>
    </p>
  </div>
  <div v-else class="lab"><p>Train a snake first (see "In the replay" above) to fill this lab with real numbers.</p></div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.shape {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.hint {
  font-size: 13px;
  color: var(--text-dim);
}
.matrix-wrap {
  overflow-x: auto;
}
.matrix {
  display: block;
  width: 100%;
  max-width: 720px;
  min-width: 420px;
  height: auto;
}
.row {
  cursor: pointer;
}
.row.sel .hit {
  fill: rgba(255, 211, 107, 0.15);
  stroke: #ffd36b;
  stroke-width: 1;
}
.lbl {
  fill: rgba(160, 175, 220, 0.8);
  font-family: var(--mono);
  font-size: 10px;
}
.result b {
  font-family: var(--mono);
  color: var(--gold);
}
</style>
