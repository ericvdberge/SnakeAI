<script setup lang="ts">
import { useActivationFunction, useSoftmax } from '../../../../layers/neural/app/composables/useActivationFunction'

/**
 * Lab: each activation function and its derivative, computed with the project's own code:
 * forward([z]) for the function, backward(outputs, [1]) for the slope.
 */
type Name = 'relu' | 'sigmoid' | 'tanh' | 'linear'
const name = ref<Name>('sigmoid')
const z = ref(1)

const fn = (x: number) => useActivationFunction(name.value).forward([x])[0]!
const slope = (x: number) => {
  const activation = useActivationFunction(name.value)
  return activation.backward(activation.forward([x]), [1])[0]!
}

const FORMULAS: Record<Name, string> = {
  relu: String.raw`\operatorname{relu}(z) = \max(0, z) \qquad \operatorname{relu}'(z) = \begin{cases} 1 & z > 0 \\ 0 & z \le 0 \end{cases}`,
  sigmoid: String.raw`\sigma(z) = \frac{1}{1 + e^{-z}} \qquad \sigma'(z) = \sigma(z)\,\bigl(1 - \sigma(z)\bigr)`,
  tanh: String.raw`\tanh(z) = \frac{e^{z} - e^{-z}}{e^{z} + e^{-z}} \qquad \tanh'(z) = 1 - \tanh^2(z)`,
  linear: String.raw`\operatorname{id}(z) = z \qquad \operatorname{id}'(z) = 1`,
}

// softmax part: three sums → three probabilities
const sums = ref([2, 1, 0.1])
const probabilities = computed(() => useSoftmax().forward(sums.value))
</script>

<template>
  <div class="lab">
    <div class="tabs" role="group" aria-label="Activation function">
      <button v-for="n in (['relu', 'sigmoid', 'tanh', 'linear'] as Name[])" :key="n" type="button" class="btn" :class="{ active: name === n }" @click="name = n">{{ n }}</button>
    </div>
    <CourseTex :expr="FORMULAS[name]" block />
    <CoursePlot
      :x-min="-5"
      :x-max="5"
      :y-min="-1.5"
      :y-max="2"
      :curves="[
        { fn, color: '#19a8ff', label: 'f(z)' },
        { fn: slope, color: '#ffd36b', label: `f′(z)`, dashed: true },
      ]"
      :points="[
        { x: z, y: fn(z), color: '#19a8ff' },
        { x: z, y: slope(z), color: '#ffd36b' },
      ]"
      x-label="z"
    />
    <label class="slider">z = <b>{{ z.toFixed(2) }}</b> → f(z) = <b>{{ fn(z).toFixed(3) }}</b>, f′(z) = <b>{{ slope(z).toFixed(3) }}</b>
      <input v-model.number="z" type="range" min="-5" max="5" step="0.05">
    </label>

    <h4>Softmax: a whole layer at once</h4>
    <div class="softmax">
      <div v-for="(_, i) in sums" :key="i" class="class">
        <label>z<sub>{{ i + 1 }}</sub> <b>{{ sums[i]!.toFixed(1) }}</b>
          <input v-model.number="sums[i]" type="range" min="-3" max="5" step="0.1">
        </label>
        <div class="bar"><i :style="{ height: `${probabilities[i]! * 100}%` }" /></div>
        <b class="p">{{ (probabilities[i]! * 100).toFixed(1) }}%</b>
      </div>
    </div>
    <p class="note">The three probabilities always add up to 100%. Raise one sum and the others must shrink: they share one total.</p>
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.slider {
  display: grid;
  gap: 4px;
  margin-top: 6px;
}
b {
  font-family: var(--mono);
  color: var(--text);
}
h4 {
  margin: 22px 0 10px;
  font-size: 15px;
}
.softmax {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.class {
  display: grid;
  gap: 8px;
  justify-items: stretch;
}
.class label {
  display: grid;
  gap: 4px;
}
.bar {
  height: 110px;
  display: flex;
  align-items: flex-end;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  overflow: hidden;
}
.bar i {
  width: 100%;
  background: linear-gradient(to top, #19a8ff, #3dffc5);
  transition: height 0.2s;
}
.p {
  text-align: center;
}
.note {
  margin: 12px 0 0 !important;
  font-size: 13px !important;
  color: var(--text-dim) !important;
}
</style>
