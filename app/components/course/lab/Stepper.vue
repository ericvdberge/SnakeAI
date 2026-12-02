<script setup lang="ts">
/**
 * Lab: a formula, run like code in a debugger. Each step highlights one line of the code,
 * shows the variables, and says in words what just happened.
 */
interface Step {
  line: number
  vars: [string, string][]
  say: string
}
interface Example {
  name: string
  tex: string
  code: string[]
  steps: Step[]
}

const fmt = (v: number) => String(Math.round(v * 1000) / 1000)

function weightedSum(): Example {
  const w = [0.5, -1, 2]
  const x = [1, 0, 1]
  const b = 0.1
  const steps: Step[] = [{ line: 0, vars: [['w', '[0.5, -1, 2]'], ['x', '[1, 0, 1]'], ['b', '0.1']], say: 'Three weights, three inputs and a bias. Σ means "loop over i and add".' }]
  let z = b
  steps.push({ line: 1, vars: [['z', fmt(z)]], say: 'Start the running total at the bias b.' })
  for (let i = 0; i < 3; i++) {
    steps.push({ line: 2, vars: [['i', String(i)], ['z', fmt(z)]], say: `Loop, round ${i + 1}: maths calls this i = ${i + 1}, code uses index ${i}.` })
    z += w[i]! * x[i]!
    steps.push({ line: 3, vars: [['w[i] × x[i]', `${w[i]} × ${x[i]} = ${fmt(w[i]! * x[i]!)}`], ['z', fmt(z)]], say: x[i] === 0 ? 'This input is 0, so its weight adds nothing, however big it is.' : `Add weight × input to the total.` })
  }
  const a = Math.max(0, z)
  steps.push({ line: 5, vars: [['z', fmt(z)], ['a', fmt(a)]], say: `Done: z = ${fmt(z)}. Then the activation: relu turns negatives into 0, so a = ${fmt(a)}.` })
  return {
    name: 'A neuron: Σ',
    tex: String.raw`z = \sum_{i=1}^{3} w_i\, x_i + b, \qquad a = \max(0, z)`,
    code: ['// w = [0.5, -1, 2], x = [1, 0, 1], b = 0.1', 'let z = b', 'for (let i = 0; i < 3; i++) {', '  z += w[i] * x[i]', '}', 'const a = Math.max(0, z)'],
    steps,
  }
}

function matrixVector(): Example {
  const W = [[1, 2, 0], [-1, 0, 3]]
  const x = [2, 1, 1]
  const z = [0, 0]
  const steps: Step[] = [{ line: 0, vars: [['W', '[[1, 2, 0], [-1, 0, 3]]'], ['x', '[2, 1, 1]']], say: 'W has 2 rows (2 neurons) and 3 columns (3 inputs). Wx means: for every row, a dot product with x.' }]
  for (let n = 0; n < 2; n++) {
    steps.push({ line: 1, vars: [['n', String(n)], ['row', JSON.stringify(W[n])]], say: `Row ${n + 1} of W: the weights of neuron ${n + 1}.` })
    for (let i = 0; i < 3; i++) {
      z[n]! += W[n]![i]! * x[i]!
      steps.push({ line: 3, vars: [['W[n][i] × x[i]', `${W[n]![i]} × ${x[i]} = ${W[n]![i]! * x[i]!}`], ['z', JSON.stringify(z)]], say: `Multiply the weight in row ${n + 1}, column ${i + 1} with input ${i + 1}, and add it to z[${n}].` })
    }
  }
  steps.push({ line: 6, vars: [['z', JSON.stringify(z)]], say: 'Two rows, so two results: one sum per neuron. That\'s all a matrix times a vector is.' })
  return {
    name: 'A layer: W·x',
    tex: String.raw`\mathbf{z} = W\mathbf{x}, \qquad z_n = \sum_{i} W_{ni}\, x_i`,
    code: ['// W = [[1, 2, 0], [-1, 0, 3]], x = [2, 1, 1]', 'for (let n = 0; n < 2; n++) {', '  for (let i = 0; i < 3; i++) {', '    z[n] += W[n][i] * x[i]', '  }', '}', '// z is now one number per row'],
    steps,
  }
}

function squaredError(): Example {
  const y = [3, 1]
  const t = [5, 1]
  let L = 0
  const steps: Step[] = [{ line: 0, vars: [['y (output)', '[3, 1]'], ['t (target)', '[5, 1]']], say: 'The network said [3, 1]; the right answer was [5, 1]. How wrong is that, as one number?' }]
  steps.push({ line: 1, vars: [['L', '0']], say: 'Start the loss at 0.' })
  for (let i = 0; i < 2; i++) {
    const d = y[i]! - t[i]!
    L += 0.5 * d * d
    steps.push({ line: 3, vars: [['difference', `${y[i]} − ${t[i]} = ${d}`], ['½ × difference²', fmt(0.5 * d * d)], ['L', fmt(L)]], say: d === 0 ? 'This output was exactly right: it adds nothing.' : 'Square the difference (so it is always positive), halve it, add it.' })
  }
  steps.push({ line: 5, vars: [['L', fmt(L)], ['∂L/∂y', `[${y[0]! - t[0]!}, ${y[1]! - t[1]!}]`]], say: 'The loss is 2. Its gradient is simply output − target: −2 says "raise the first output", 0 says "the second is fine".' })
  return {
    name: 'A loss: ½(y − t)²',
    tex: String.raw`L = \tfrac12 \sum_i (y_i - t_i)^2, \qquad \frac{\partial L}{\partial y_i} = y_i - t_i`,
    code: ['// y = [3, 1], t = [5, 1]', 'let L = 0', 'for (let i = 0; i < 2; i++) {', '  L += 0.5 * (y[i] - t[i]) ** 2', '}', 'const gradient = y.map((yi, i) => yi - t[i])'],
    steps,
  }
}

function derivative(): Example {
  const f = (w: number) => w * w
  const w = 3
  const eps = 0.001
  const up = f(w + eps)
  const down = f(w - eps)
  const slope = (up - down) / (2 * eps)
  return {
    name: 'A derivative: ∂f/∂w',
    tex: String.raw`f(w) = w^2, \qquad \frac{\partial f}{\partial w} \approx \frac{f(w + \varepsilon) - f(w - \varepsilon)}{2\varepsilon}`,
    code: ['const f = (w) => w ** 2', 'const w = 3, eps = 0.001', 'const up = f(w + eps)', 'const down = f(w - eps)', 'const slope = (up - down) / (2 * eps)', '// the exact answer is 2w = 6'],
    steps: [
      { line: 0, vars: [['f(w)', 'w × w']], say: 'The derivative answers: if I nudge w a tiny bit, how much does f change, per unit of nudge?' },
      { line: 1, vars: [['w', '3'], ['ε (eps)', '0.001']], say: 'We look at w = 3, and nudge by ε = 0.001.' },
      { line: 2, vars: [['f(3.001)', String(up)]], say: 'Nudge w up a little and compute f.' },
      { line: 3, vars: [['f(2.999)', String(down)]], say: 'Nudge w down a little and compute f.' },
      { line: 4, vars: [['up − down', fmt(up - down)], ['÷ 2ε', fmt(slope)]], say: `The change, divided by the size of the nudge (2ε): ${fmt(slope)}.` },
      { line: 5, vars: [['∂f/∂w', fmt(slope)]], say: 'So at w = 3, f grows about 6 times as fast as w. That number is the derivative. Backpropagation computes exactly this, for every weight, without nudging.' },
    ],
  }
}

const examples = [weightedSum(), matrixVector(), squaredError(), derivative()]
const which = ref(0)
const index = ref(0)
const example = computed(() => examples[which.value]!)
const step = computed(() => example.value.steps[index.value]!)
const codeHtml = computed(() => highlightTs(example.value.code))
watch(which, () => (index.value = 0))

let timer: ReturnType<typeof setInterval> | null = null
const running = ref(false)
function run() {
  if (running.value) return stop()
  if (index.value >= example.value.steps.length - 1) index.value = 0
  running.value = true
  timer = setInterval(() => {
    if (index.value >= example.value.steps.length - 1) return stop()
    index.value++
  }, 1300)
}
function stop() {
  running.value = false
  if (timer) clearInterval(timer)
  timer = null
}
onBeforeUnmount(stop)
</script>

<template>
  <div class="lab stepper">
    <div class="tabs" role="group" aria-label="Formula">
      <button v-for="(ex, i) in examples" :key="ex.name" type="button" class="btn" :class="{ active: which === i }" @click="which = i; stop()">{{ ex.name }}</button>
    </div>
    <CourseTex :expr="example.tex" block />
    <div class="grid">
      <pre class="code"><code><span
        v-for="(line, i) in codeHtml"
        :key="i"
        class="line"
        :class="{ current: i === step.line }"
      ><span class="no">{{ i + 1 }}</span><span v-html="line || ' '" /></span></code></pre>
      <div class="state">
        <p class="label">Variables</p>
        <table>
          <tbody>
            <tr v-for="[name, value] in step.vars" :key="name"><td>{{ name }}</td><td class="val">{{ value }}</td></tr>
          </tbody>
        </table>
        <p class="say">{{ step.say }}</p>
      </div>
    </div>
    <div class="controls">
      <button type="button" class="btn" :disabled="index === 0" @click="stop(); index--">← Back</button>
      <button type="button" class="btn primary" :disabled="index >= example.steps.length - 1" @click="stop(); index++">Step →</button>
      <button type="button" class="btn" @click="run">{{ running ? 'Stop' : 'Run' }}</button>
      <button type="button" class="btn" @click="stop(); index = 0">Reset</button>
      <span class="count">step {{ index + 1 }} of {{ example.steps.length }}</span>
    </div>
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  gap: 14px;
}
.code {
  margin: 0;
  padding: 10px 0;
  border-radius: 12px;
  background: #060a18;
  border: 1px solid rgba(120, 160, 255, 0.15);
  overflow-x: auto;
  font-family: var(--mono);
  font-size: 13px;
  line-height: 1.75;
  font-variant-ligatures: none;
}
.line {
  display: block;
  white-space: pre;
  padding-right: 12px;
  color: #d8def5;
  transition: background 0.2s;
}
.line.current {
  background: rgba(255, 211, 107, 0.14);
  box-shadow: inset 3px 0 0 var(--gold);
}
.no {
  display: inline-block;
  width: 32px;
  padding-right: 10px;
  text-align: right;
  color: rgba(139, 149, 184, 0.45);
}
.code :deep(.c) { color: #6f7fa8; font-style: italic; }
.code :deep(.s) { color: #9ee6a8; }
.code :deep(.k) { color: #ff8fd8; }
.code :deep(.n) { color: #ffc07a; }
.code :deep(.f) { color: #6fd8ff; }
.state {
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid rgba(255, 211, 107, 0.3);
  background: rgba(255, 211, 107, 0.04);
}
.label {
  margin: 0 0 6px !important;
  font-size: 11px !important;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--gold) !important;
}
table {
  width: 100%;
  margin: 0 0 10px !important;
  display: table !important;
}
td {
  padding: 4px 6px !important;
  font-family: var(--mono);
  font-size: 13px !important;
}
.val {
  text-align: right;
  color: var(--gold);
}
.say {
  margin: 0 !important;
  font-size: 15px !important;
}
.controls {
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
@media (max-width: 760px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
