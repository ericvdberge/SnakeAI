<script setup lang="ts">
import type { FormulaDecoder } from '../../../course/decoder'

interface Entry {
  tex: string
  say: string
  code: string
}

const NUMBERS: Entry[] = [
  { tex: 'x', say: 'one number (italic letter)', code: 'const x = 0.7' },
  { tex: String.raw`\mathbf{x}`, say: 'a list of numbers, a "vector" (bold letter)', code: 'const x = [1, 0, 1]' },
  { tex: 'W', say: 'a table of numbers, a "matrix" (capital letter)', code: 'const W = [[1, 2], [3, 4]]' },
  { tex: String.raw`x_i`, say: '"x sub i": item number i of the list x', code: 'x[i - 1]  // maths counts from 1!' },
  { tex: String.raw`W_{ni}`, say: 'row n, column i of the table W', code: 'W[n - 1][i - 1]' },
  { tex: String.raw`\mathbf{a}^{(l)}`, say: 'a superscript in brackets is a label: the a of layer l', code: 'activations[l]' },
  { tex: String.raw`x^2`, say: 'a superscript without brackets is a power: x squared', code: 'x ** 2' },
  { tex: String.raw`x \in \mathbb{R}`, say: '"x is in R": x is a real number (a normal decimal number)', code: 'x: number' },
  { tex: String.raw`\mathbf{x} \in \mathbb{R}^{n}`, say: 'x is a list of n numbers', code: 'x: number[]  // length n' },
  { tex: String.raw`W \in \mathbb{R}^{m \times n}`, say: 'W is a table with m rows and n columns', code: 'W: number[][]  // m × n' },
]

const SUMS: Entry[] = [
  { tex: String.raw`\sum_{i=1}^{n} x_i`, say: '"sum over i from 1 to n": add up all x_i, a loop that adds', code: 'let s = 0\nfor (let i = 0; i < n; i++) s += x[i]' },
  { tex: String.raw`\mathbf{w} \cdot \mathbf{x}`, say: '"dot product": multiply item by item, then add everything', code: 'w.reduce((s, wi, i) => s + wi * x[i], 0)' },
  { tex: String.raw`W\mathbf{x}`, say: '"matrix times vector": a dot product for every row', code: 'W.map(row => dot(row, x))' },
  { tex: String.raw`\mathbf{a} \odot \mathbf{b}`, say: 'multiply item by item, keep the list', code: 'a.map((ai, i) => ai * b[i])' },
  { tex: String.raw`W^{\top}`, say: '"W transposed": rows become columns', code: 'W[0].map((_, i) => W.map(row => row[i]))' },
  { tex: String.raw`\lVert \mathbf{w} \rVert`, say: 'the length of a vector', code: 'Math.sqrt(w.reduce((s, v) => s + v * v, 0))' },
]

const FUNCTIONS: Entry[] = [
  { tex: 'f(z)', say: '"f of z": call function f with z', code: 'f(z)' },
  { tex: String.raw`f\bigl(g(x)\bigr)`, say: 'a function inside a function', code: 'f(g(x))' },
  { tex: String.raw`\max(0, z)`, say: 'the biggest of the values', code: 'Math.max(0, z)' },
  { tex: String.raw`\arg\max_a Q(s, a)`, say: '"arg max": not the biggest value, but which a gives it', code: 'q.indexOf(Math.max(...q))' },
  { tex: String.raw`e^{z}`, say: 'e (2.718…) to the power z', code: 'Math.exp(z)' },
  { tex: String.raw`\ln p`, say: 'the natural logarithm, the opposite of e^…', code: 'Math.log(p)' },
  { tex: String.raw`|x|`, say: 'the absolute value: drop the minus sign', code: 'Math.abs(x)' },
  { tex: String.raw`\begin{cases} 1 & z > 0 \\ 0 & \text{otherwise} \end{cases}`, say: 'a big curly bracket is an if / else', code: 'z > 0 ? 1 : 0' },
]

const STATEMENTS: Entry[] = [
  { tex: 'a = b', say: 'in maths, "=" says two things are equal (a fact, not an action)', code: 'a === b' },
  { tex: String.raw`w \leftarrow w - \eta g`, say: 'the arrow is an assignment: w becomes …', code: 'w = w - lr * g' },
  { tex: String.raw`a \approx b`, say: '"approximately equal"', code: 'Math.abs(a - b) < 1e-6' },
  { tex: String.raw`A \Rightarrow B`, say: '"so" / "therefore": from A follows B', code: '// therefore' },
  { tex: String.raw`\Delta w`, say: '"delta w": a change in w', code: 'const change = newW - w' },
]

const CHANGE: Entry[] = [
  { tex: String.raw`\frac{\partial L}{\partial w}`, say: '"the partial derivative of L with respect to w": if I nudge w up a tiny bit, how much does L change? (a ratio, not a division you compute)', code: '(L(w + eps) - L(w - eps)) / (2 * eps)' },
  { tex: String.raw`\nabla L`, say: '"the gradient of L": that number for every weight, as one list', code: 'layer.weightGradients' },
  { tex: String.raw`\lim_{h \to 0}`, say: '"as h gets closer and closer to 0": use a really tiny h', code: 'const h = 1e-6' },
  { tex: String.raw`\mathbb{E}[X]`, say: '"the expected value of X": its average over many tries', code: 'average(manyTriesOf(X))' },
]

const GREEK: Entry[] = [
  { tex: String.raw`\eta`, say: 'eta: the learning rate (the step size)', code: 'learningRate' },
  { tex: String.raw`\gamma`, say: 'gamma: how much future rewards count', code: 'options.gamma' },
  { tex: String.raw`\varepsilon`, say: 'epsilon: a tiny number, or the chance of a random move', code: 'eps / epsilon' },
  { tex: String.raw`\delta`, say: 'delta (small d): the error signal of a neuron in backprop', code: 'dSums' },
  { tex: String.raw`\sigma`, say: 'sigma (small s): the sigmoid function', code: 'useSigmoid()' },
  { tex: String.raw`\Sigma`, say: 'Sigma (capital S): sum, add up', code: 'for … total +=' },
  { tex: String.raw`\theta`, say: 'theta: all the weights and biases together', code: 'network.layers' },
  { tex: String.raw`\alpha`, say: 'alpha: a step size (in Q-learning)', code: 'alpha' },
]

const GROUPS = [
  { title: '1 · Numbers, lists and tables', entries: NUMBERS },
  { title: '2 · Adding things up', entries: SUMS },
  { title: '3 · Functions', entries: FUNCTIONS },
  { title: '4 · Statements and assignments', entries: STATEMENTS },
  { title: '5 · Change (calculus, without the scary part)', entries: CHANGE },
  { title: '6 · The Greek letters of this course', entries: GREEK },
]

const neuron = String.raw`z = \sum_{i=1}^{n} w_i\, x_i + b`
const neuronDecoder: FormulaDecoder = {
  words: 'z is a running total: start with b, then for every input, add that input times its weight.',
  symbols: [
    ['z', 'the result: the neuron\'s sum', 'z'],
    [String.raw`\sum_{i=1}^{n}`, 'a loop: do the part after it for i = 1, 2, …, n and add the results', 'for (let i …)'],
    ['w_i', 'weight number i', 'w[i]'],
    ['x_i', 'input number i', 'x[i]'],
    [String.raw`w_i\,x_i`, 'two symbols next to each other means multiply', 'w[i] * x[i]'],
    ['b', 'the bias, added once (it\'s outside the Σ)', 'b'],
  ],
  code: 'let z = b\nfor (let i = 0; i < n; i++) {\n  z += w[i] * x[i]\n}',
  example: ['w = [2, −1], x = [1, 3], b = 0.5', 'z = 0.5 + (2 × 1) + (−1 × 3)', 'z = 0.5 + 2 − 3 = −0.5'],
}
</script>

<template>
  <div>
    <CourseSection kind="theory" title="A formula is just very short code">
      <p>
        If formulas feel like a wall, here's the secret: <strong>a formula is a piece of code</strong>, written for people with pens instead of keyboards.
        That's why it uses single letters instead of names, and symbols instead of loops. Once you know about twenty symbols, you can translate every
        formula in this course into a few lines of JavaScript. You already know how to read those.
      </p>
      <p>Take the most important formula of the whole course, a neuron:</p>
      <CourseFormula :expr="neuron" :decode="neuronDecoder" />
      <p>
        Press <strong>Decode</strong>. Every block formula in this course has that button: it explains the formula in plain words, symbol by symbol, as code,
        and with small numbers. You can also tick <strong>Explain every formula</strong> at the top of any lesson to open them all.
      </p>

      <div class="callout key">
        <span class="title">How to decode any formula, in five steps</span>
        <ol>
          <li><strong>What is being calculated?</strong> Whatever is left of the <CourseTex expr="=" /> (or <CourseTex expr="\leftarrow" />) is the result, the variable you're computing.</li>
          <li><strong>Name every symbol.</strong> Look each one up in the dictionary below. Write its meaning above it if that helps.</li>
          <li><strong>Find the loops.</strong> A <CourseTex expr="\Sigma" /> is a for-loop that adds; a small <CourseTex expr="i" /> or <CourseTex expr="n" /> below a letter is the loop counter used as an index.</li>
          <li><strong>Plug in tiny numbers.</strong> Use 2 or 3 items, simple values like 1, 2, 0.5. Calculate it by hand once.</li>
          <li><strong>Write it as code.</strong> If you can write the loop, you understand the formula.</li>
        </ol>
      </div>

      <h3>The dictionary</h3>
      <p>Every symbol this course uses, with how to say it and what it is in JavaScript. Come back here whenever a formula stops you.</p>
      <div v-for="group in GROUPS" :key="group.title" class="group">
        <h4>{{ group.title }}</h4>
        <table class="dictionary">
          <thead><tr><th>maths</th><th>read it as</th><th>in JavaScript</th></tr></thead>
          <tbody>
            <tr v-for="e in group.entries" :key="e.tex">
              <td class="math"><CourseTex :expr="e.tex" /></td>
              <td>{{ e.say }}</td>
              <td><code class="js">{{ e.code }}</code></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="callout warn">
        <span class="title">Two traps that confuse everyone</span>
        <p><strong>Maths counts from 1, code from 0.</strong> <CourseTex expr="x_1" /> is the first item, which is <code>x[0]</code> in JavaScript.</p>
        <p><strong>A small number up high can mean two things.</strong> <CourseTex expr="x^2" /> is "x squared", but <CourseTex expr="\mathbf{a}^{(2)}" />, in brackets, is just a label: "the a that belongs to layer 2".</p>
      </div>

      <h3>About the ∂ symbol</h3>
      <p>
        <CourseTex expr="\frac{\partial L}{\partial w}" /> looks like a fraction but you never divide anything. Read it as one word: <em>"how sensitive is L to w?"</em>
        Nudge <em>w</em> up by a tiny bit; if <em>L</em> goes up 3 times as much, the answer is 3. If <em>L</em> goes down, it's negative.
        That's all a derivative is, and the lab below calculates one by actually nudging. Most of the course is about computing this number
        quickly for every weight, because it tells each weight which way to move.
      </p>
    </CourseSection>

    <CourseSection kind="code" title="The neuron formula, in the project">
      <p>Compare the formula above with the real code. The <CourseTex expr="\Sigma" /> became a <code>for</code> loop, <CourseTex expr="b" /> became the starting value of <code>sum</code>, and <CourseTex expr="w_i x_i" /> became <code>weights[i] * inputs[i]</code>:</p>
      <CourseCode name="denseForward" :highlight="['let sum = layer.biases[neuron]', 'sum += weights[i]! * inputs[i]!']" />
    </CourseSection>

    <CourseSection kind="lab" title="Run a formula like a debugger">
      <p>
        Pick a formula and press <strong>Step</strong>. The highlighted line is what runs right now; the table shows the variables, and the sentence says what
        just happened. These four formulas are the building blocks of everything in the course.
      </p>
      <CourseLabStepper />
    </CourseSection>
  </div>
</template>

<style scoped>
.group h4 {
  margin: 22px 0 8px;
  font-size: 16px;
}
.dictionary td {
  vertical-align: middle;
}
.dictionary .math {
  width: 1%;
  white-space: nowrap;
  text-align: center;
  font-size: 1.05em;
}
.js {
  white-space: pre;
  font-variant-ligatures: none;
}
</style>
