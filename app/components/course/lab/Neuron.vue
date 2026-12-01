<script setup lang="ts">
import { useActivationFunction, type ActivationName } from '../../../../layers/neural/app/composables/useActivationFunction'

/** Lab: one neuron with three inputs. Move the inputs, weights and bias and watch z and a change. */
const inputs = ref([1, 0, 1])
const weights = ref([0.8, -1.2, 0.5])
const bias = ref(-0.3)
const activation = ref<Exclude<ActivationName, 'softmax'>>('relu')

const z = computed(() => inputs.value.reduce((sum, x, i) => sum + weights.value[i]! * x, bias.value))
const a = computed(() => useActivationFunction(activation.value).forward([z.value])[0]!)
const f = (x: number) => useActivationFunction(activation.value).forward([x])[0]!

const sumTex = computed(() => {
  const terms = inputs.value.map((x, i) => `(${weights.value[i]!.toFixed(1)})(${x.toFixed(1)})`).join(' + ')
  return String.raw`z = ${terms} + (${bias.value.toFixed(1)}) = \mathbf{${z.value.toFixed(2)}}`
})
const NAMES = { relu: String.raw`\operatorname{relu}`, sigmoid: String.raw`\sigma`, tanh: String.raw`\tanh`, linear: String.raw`\operatorname{id}` }
const outTex = computed(() => String.raw`a = ${NAMES[activation.value]}(${z.value.toFixed(2)}) = \mathbf{${a.value.toFixed(3)}}`)
</script>

<template>
  <div class="lab neuron-lab">
    <div class="grid">
      <div class="controls">
        <div v-for="(_, i) in inputs" :key="i" class="row">
          <label>x<sub>{{ i + 1 }}</sub> <b>{{ inputs[i]!.toFixed(1) }}</b>
            <input v-model.number="inputs[i]" type="range" min="-1" max="1" step="0.1">
          </label>
          <label>w<sub>{{ i + 1 }}</sub> <b>{{ weights[i]!.toFixed(1) }}</b>
            <input v-model.number="weights[i]" type="range" min="-2" max="2" step="0.1">
          </label>
        </div>
        <div class="row">
          <label>bias b <b>{{ bias.toFixed(1) }}</b>
            <input v-model.number="bias" type="range" min="-2" max="2" step="0.1">
          </label>
          <label>activation f
            <select v-model="activation">
              <option value="relu">relu</option>
              <option value="sigmoid">sigmoid</option>
              <option value="tanh">tanh</option>
              <option value="linear">linear</option>
            </select>
          </label>
        </div>
      </div>
      <div class="result">
        <CourseTex :expr="sumTex" block />
        <CourseTex :expr="outTex" block />
        <CoursePlot
          :x-min="-4"
          :x-max="4"
          :y-min="-1.5"
          :y-max="4"
          :curves="[{ fn: f, color: '#19a8ff', label: `a = f(z)` }]"
          :points="[{ x: Math.max(-4, Math.min(4, z)), y: a, color: '#ffd36b', label: `(${z.toFixed(2)}, ${a.toFixed(2)})` }]"
          x-label="z"
          y-label="a"
          :height="200"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
  gap: 18px;
}
.controls {
  display: grid;
  gap: 10px;
  align-content: start;
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
}
label {
  display: grid;
  gap: 4px;
}
label b {
  font-family: var(--mono);
  color: var(--text);
}
select {
  font: inherit;
  padding: 4px 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: #0b1124;
  color: var(--text);
}
@media (max-width: 760px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
