<script setup lang="ts">
import { useMeanSquaredError } from '../../../../layers/neural/app/composables/useMeanSquaredError'
import { useNeuralNetwork } from '../../../../layers/neural/app/composables/useNeuralNetwork'

/**
 * Lab: the smallest network with two layers:  z = w₁x,  a = σ(z),  y = w₂a,  L = ½(y − t)².
 * The gradient ∂L/∂w₁ is computed three ways, and they agree:
 *   1. the chain rule by hand, 2. a numerical nudge, 3. the project's own backpropagation code.
 */
const x = ref(1.5)
const w1 = ref(0.8)
const w2 = ref(-1.2)
const t = ref(1)

const sigmoid = (v: number) => 1 / (1 + Math.exp(-v))
function lossAt(weight1: number, weight2: number) {
  const y = weight2 * sigmoid(weight1 * x.value)
  return 0.5 * (y - t.value) ** 2
}

const forward = computed(() => {
  const z = w1.value * x.value
  const a = sigmoid(z)
  const y = w2.value * a
  return { z, a, y, L: 0.5 * (y - t.value) ** 2 }
})

// 1. chain rule, factor by factor
const chain = computed(() => {
  const { a, y } = forward.value
  const dLdy = y - t.value
  const dyda = w2.value
  const dadz = a * (1 - a)
  const dzdw1 = x.value
  const dydw2 = a
  return { dLdy, dyda, dadz, dzdw1, dydw2, dw1: dLdy * dyda * dadz * dzdw1, dw2: dLdy * dydw2 }
})

// 2. numerical: nudge the weight a tiny bit each way
const numeric = computed(() => {
  const eps = 1e-5
  return {
    dw1: (lossAt(w1.value + eps, w2.value) - lossAt(w1.value - eps, w2.value)) / (2 * eps),
    dw2: (lossAt(w1.value, w2.value + eps) - lossAt(w1.value, w2.value - eps)) / (2 * eps),
  }
})

// 3. the project's backpropagation (useDenseLayer.backward), on a 1 → 1 → 1 network
const code = computed(() => {
  const net = useNeuralNetwork(1).dense(1, 'sigmoid').dense(1, 'linear').build()
  net.layers[0]!.weights = [[w1.value]]
  net.layers[0]!.biases = [0]
  net.layers[1]!.weights = [[w2.value]]
  net.layers[1]!.biases = [0]
  const out = net.predict([x.value])
  net.backward(useMeanSquaredError().backward(out, [t.value]))
  return { dw1: net.layers[0]!.weightGradients[0]![0]!, dw2: net.layers[1]!.weightGradients[0]![0]! }
})

const f = (v: number, d = 4) => v.toFixed(d)
</script>

<template>
  <div class="lab">
    <div class="sliders">
      <label>x <b>{{ x.toFixed(1) }}</b><input v-model.number="x" type="range" min="-3" max="3" step="0.1"></label>
      <label>w₁ <b>{{ w1.toFixed(1) }}</b><input v-model.number="w1" type="range" min="-3" max="3" step="0.1"></label>
      <label>w₂ <b>{{ w2.toFixed(1) }}</b><input v-model.number="w2" type="range" min="-3" max="3" step="0.1"></label>
      <label>target t <b>{{ t.toFixed(1) }}</b><input v-model.number="t" type="range" min="-2" max="2" step="0.1"></label>
    </div>

    <p class="step">Forward</p>
    <CourseTex :expr="String.raw`z = w_1 x = ${f(forward.z, 3)} \;\to\; a = \sigma(z) = ${f(forward.a, 3)} \;\to\; y = w_2 a = ${f(forward.y, 3)} \;\to\; L = \tfrac12 (y - t)^2 = ${f(forward.L, 3)}`" block />

    <p class="step">1 · Chain rule, factor by factor</p>
    <CourseTex :expr="String.raw`\frac{\partial L}{\partial w_1} = \underbrace{\frac{\partial L}{\partial y}}_{y - t = ${f(chain.dLdy, 3)}} \cdot \underbrace{\frac{\partial y}{\partial a}}_{w_2 = ${f(chain.dyda, 2)}} \cdot \underbrace{\frac{\partial a}{\partial z}}_{a(1-a) = ${f(chain.dadz, 3)}} \cdot \underbrace{\frac{\partial z}{\partial w_1}}_{x = ${f(chain.dzdw1, 2)}} = ${f(chain.dw1)}`" block />
    <CourseTex :expr="String.raw`\frac{\partial L}{\partial w_2} = \frac{\partial L}{\partial y} \cdot \frac{\partial y}{\partial w_2} = (${f(chain.dLdy, 3)})(${f(chain.dydw2, 3)}) = ${f(chain.dw2)}`" block />

    <table>
      <thead>
        <tr><th>method</th><th class="num">∂L/∂w₁</th><th class="num">∂L/∂w₂</th></tr>
      </thead>
      <tbody>
        <tr><td>1 · chain rule by hand</td><td class="num">{{ f(chain.dw1, 6) }}</td><td class="num">{{ f(chain.dw2, 6) }}</td></tr>
        <tr><td>2 · numerical nudge, ε = 10⁻⁵</td><td class="num">{{ f(numeric.dw1, 6) }}</td><td class="num">{{ f(numeric.dw2, 6) }}</td></tr>
        <tr><td>3 · <code>network.backward()</code></td><td class="num">{{ f(code.dw1, 6) }}</td><td class="num">{{ f(code.dw2, 6) }}</td></tr>
      </tbody>
    </table>
    <p class="note">All three agree to about 6 decimals: the backprop code is exactly the chain rule. This is what the gradient-check tests in the project verify for every layer.</p>
  </div>
</template>

<style scoped>
.sliders {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
label {
  display: grid;
  gap: 4px;
}
b {
  font-family: var(--mono);
  color: var(--text);
}
.step {
  margin: 16px 0 0 !important;
  font-size: 13px !important;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--accent) !important;
}
.note {
  font-size: 13px !important;
  color: var(--text-dim) !important;
}
@media (max-width: 700px) {
  .sliders {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
}
</style>
