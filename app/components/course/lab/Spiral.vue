<script setup lang="ts">
import X from '../../../../layers/neural/data/spiral-X.json'
import Y from '../../../../layers/neural/data/spiral-y.json'
import { useAccuracy } from '../../../../layers/neural/app/composables/useAccuracy'
import { useCategoricalCrossEntropy } from '../../../../layers/neural/app/composables/useCategoricalCrossEntropy'
import { useNeuralNetwork, type Network } from '../../../../layers/neural/app/composables/useNeuralNetwork'
import { useRandom } from '../../../../layers/neural/app/composables/useRandom'

/**
 * Lab: train a classifier on the spiral dataset, live, with the project's own network code.
 * The background shows which class the network predicts everywhere: its decision regions.
 */
const examples = (X as number[][]).map((input, i) => ({ input, target: (Y as number[])[i]! }))
const PRESETS = [
  { label: 'No hidden layer', hidden: [] as number[] },
  { label: '1 × 16', hidden: [16] },
  { label: '2 × 32', hidden: [32, 32] },
]
const COLORS = [[25, 168, 255], [255, 61, 242], [61, 255, 197]] as const

const preset = ref(2)
const learningRate = ref(0.5)
const batchSize = 32
const epoch = ref(0)
const running = ref(false)
const losses = shallowRef<number[]>([])
const accuracies = shallowRef<number[]>([])
const canvas = ref<HTMLCanvasElement>()
let network: Network
let random = useRandom(1)
let frame = 0

// the data spans roughly -1..1; leave a margin around it
const xs = examples.map(e => e.input[0]!)
const ys = examples.map(e => e.input[1]!)
const bounds = { x0: Math.min(...xs) - 0.1, x1: Math.max(...xs) + 0.1, y0: Math.min(...ys) - 0.1, y1: Math.max(...ys) + 0.1 }

function build() {
  const builder = useNeuralNetwork(2)
  PRESETS[preset.value]!.hidden.forEach(size => builder.dense(size, 'relu'))
  network = builder.dense(3, 'softmax').build({ learningRate: learningRate.value, seed: 1 })
  random = useRandom(1)
  epoch.value = 0
  losses.value = []
  accuracies.value = []
  draw()
}

/** One epoch: shuffle, then one gradient step per batch of 32. Returns the average loss. */
function trainEpoch(): number {
  const shuffled = [...examples].sort(() => random() - 0.5)
  let total = 0
  for (let i = 0; i < shuffled.length; i += batchSize) {
    const batch = shuffled.slice(i, i + batchSize)
    total += network.train(batch, useCategoricalCrossEntropy()) * batch.length
  }
  epoch.value++
  return total / shuffled.length
}

function draw() {
  const c = canvas.value?.getContext('2d')
  if (!c || !canvas.value) return
  const size = canvas.value.width
  const cells = 48
  const cell = size / cells
  // decision regions: the predicted probabilities mixed into a colour
  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const px = bounds.x0 + ((gx + 0.5) / cells) * (bounds.x1 - bounds.x0)
      const py = bounds.y1 - ((gy + 0.5) / cells) * (bounds.y1 - bounds.y0)
      const p = network.predict([px, py])
      const rgb = [0, 1, 2].map(ch => p.reduce((sum, prob, k) => sum + prob * COLORS[k]![ch]!, 0))
      c.fillStyle = `rgb(${rgb.map(v => Math.round(v * 0.35 + 6)).join(',')})`
      c.fillRect(gx * cell, gy * cell, cell + 1, cell + 1)
    }
  }
  // the data points
  for (const { input, target } of examples) {
    const px = ((input[0]! - bounds.x0) / (bounds.x1 - bounds.x0)) * size
    const py = ((bounds.y1 - input[1]!) / (bounds.y1 - bounds.y0)) * size
    c.beginPath()
    c.arc(px, py, size / 110, 0, Math.PI * 2)
    c.fillStyle = `rgb(${COLORS[target]!.join(',')})`
    c.fill()
    c.strokeStyle = 'rgba(0,0,0,.6)'
    c.stroke()
  }
}

function loop() {
  frame = requestAnimationFrame(loop)
  if (!running.value) return
  const started = performance.now()
  let loss = 0
  while (performance.now() - started < 12) loss = trainEpoch()
  const accuracy = useAccuracy(examples.map(e => network.predict(e.input)), examples.map(e => e.target))
  losses.value = [...losses.value, loss]
  accuracies.value = [...accuracies.value, accuracy]
  draw()
  if (epoch.value >= 1500) running.value = false
}

watch([preset, learningRate], () => {
  running.value = false
  build()
})
onMounted(() => {
  build()
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => cancelAnimationFrame(frame))

const accuracy = computed(() => accuracies.value.at(-1) ?? 0)
</script>

<template>
  <div class="lab spiral">
    <div class="view">
      <canvas ref="canvas" width="420" height="420" aria-label="Spiral dataset with the network's decision regions" />
    </div>
    <div class="side">
      <div class="tabs" role="group" aria-label="Hidden layers">
        <button v-for="(p, i) in PRESETS" :key="p.label" type="button" class="btn" :class="{ active: preset === i }" @click="preset = i">{{ p.label }}</button>
      </div>
      <label>learning rate η <b>{{ learningRate.toFixed(2) }}</b><input v-model.number="learningRate" type="range" min="0.05" max="1.5" step="0.05"></label>
      <div class="buttons">
        <button type="button" class="btn primary" @click="running = !running">{{ running ? 'Pause' : epoch ? 'Resume' : 'Train' }}</button>
        <button type="button" class="btn" @click="trainEpoch(); draw()">1 epoch</button>
        <button type="button" class="btn" @click="running = false; build()">Reset</button>
      </div>
      <dl>
        <div><dt>epoch</dt><dd>{{ epoch }}</dd></div>
        <div><dt>updates</dt><dd>{{ epoch * Math.ceil(examples.length / batchSize) }}</dd></div>
        <div><dt>accuracy</dt><dd>{{ (accuracy * 100).toFixed(1) }}%</dd></div>
      </dl>
      <MetricChart title="Loss" :series="[{ label: 'cross-entropy', values: losses, color: '#ff3df2', fill: true }]" :height="90" :y-min="0" />
      <MetricChart title="Accuracy" :series="[{ label: 'accuracy', values: accuracies, color: '#3dffc5', fill: true }]" :height="90" :y-min="0" :format="(v: number) => `${(v * 100).toFixed(0)}%`" />
    </div>
  </div>
</template>

<style scoped>
.spiral {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 18px;
}
canvas {
  width: 100%;
  height: auto;
  border-radius: 12px;
  image-rendering: auto;
  box-shadow: 0 0 0 1px rgba(120, 160, 255, 0.18);
}
.side {
  display: grid;
  gap: 10px;
  align-content: start;
}
.tabs,
.buttons {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
label {
  display: grid;
  gap: 4px;
}
b {
  font-family: var(--mono);
  color: var(--text);
}
dl {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}
dt {
  font-size: 12px;
  color: var(--text-dim);
}
dd {
  margin: 0;
  font-family: var(--mono);
  font-size: 18px;
}
@media (max-width: 760px) {
  .spiral {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
