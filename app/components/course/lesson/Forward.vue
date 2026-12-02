<script setup lang="ts">
import { FORWARD as D } from '../../../course/decoders/part1'
const { explanation, run } = useCourseReplay()

const T = {
  layer: String.raw`\mathbf{z} = W\mathbf{x} + \mathbf{b}, \qquad \mathbf{a} = f(\mathbf{z})`,
  matrix: String.raw`\begin{pmatrix} z_1 \\ z_2 \\ \vdots \\ z_m \end{pmatrix} = \begin{pmatrix} w_{11} & w_{12} & \cdots & w_{1n} \\ w_{21} & w_{22} & \cdots & w_{2n} \\ \vdots & & \ddots & \vdots \\ w_{m1} & w_{m2} & \cdots & w_{mn} \end{pmatrix} \begin{pmatrix} x_1 \\ x_2 \\ \vdots \\ x_n \end{pmatrix} + \begin{pmatrix} b_1 \\ b_2 \\ \vdots \\ b_m \end{pmatrix}`,
  shapes: String.raw`W \in \mathbb{R}^{m \times n},\quad \mathbf{x} \in \mathbb{R}^{n},\quad \mathbf{b},\mathbf{z},\mathbf{a} \in \mathbb{R}^{m}`,
  network: String.raw`\mathbf{a}^{(0)} = \mathbf{x}, \qquad \mathbf{z}^{(l)} = W^{(l)}\mathbf{a}^{(l-1)} + \mathbf{b}^{(l)}, \qquad \mathbf{a}^{(l)} = f^{(l)}\bigl(\mathbf{z}^{(l)}\bigr), \qquad \hat{\mathbf{y}} = \mathbf{a}^{(L)}`,
  composed: String.raw`\hat{\mathbf{y}} = W^{(3)}\,\operatorname{relu}\!\Bigl(W^{(2)}\,\operatorname{relu}\bigl(W^{(1)}\mathbf{x} + \mathbf{b}^{(1)}\bigr) + \mathbf{b}^{(2)}\Bigr) + \mathbf{b}^{(3)}`,
  he: String.raw`w \sim \mathcal{U}\!\left(-\sqrt{\tfrac{2}{n}},\; \sqrt{\tfrac{2}{n}}\right), \qquad \operatorname{Var}(w) = \frac{2}{3n}`,
  batch: String.raw`Z = X W^{\top} + \mathbf{1}\mathbf{b}^{\top}, \qquad X \in \mathbb{R}^{B \times n},\; Z \in \mathbb{R}^{B \times m}`,
}

const layers = computed(() => {
  const r = run.value
  const sizes = r?.sizes ?? [11, 24, 16, 3]
  return sizes.slice(1).map((m, l) => ({ name: l === sizes.length - 2 ? 'output (linear)' : `hidden ${l + 1} (relu)`, n: sizes[l]!, m, params: m * sizes[l]! + m }))
})
const totalParams = computed(() => layers.value.reduce((s, l) => s + l.params, 0))
</script>

<template>
  <div>
    <CourseSection kind="theory" title="A layer is a matrix multiplication">
      <p>
        A layer is <em>m</em> neurons that all look at the same <em>n</em> inputs. Writing each neuron's weights as a row of a matrix
        <CourseTex expr="W" />, all <em>m</em> weighted sums become one matrix–vector product:
      </p>
      <CourseFormula :expr="T.layer" :decode="D.layer" />
      <CourseFormula :expr="T.matrix" :decode="D.matrix" />
      <p>
        Row <em>j</em> of <CourseTex expr="W" /> holds neuron <em>j</em>'s weights, so <CourseTex expr="z_j = \mathbf{w}_j \cdot \mathbf{x} + b_j" />,
        exactly the neuron from lesson 1. Always check the shapes; they catch most mistakes:
      </p>
      <CourseFormula :expr="T.shapes" :decode="D.shapes" />

      <h3>The whole network: layers in a row</h3>
      <p>Call the input <CourseTex expr="\mathbf{a}^{(0)}" />. Every layer <em>l</em> takes the previous layer's output and produces its own:</p>
      <CourseFormula :expr="T.network" :decode="D.network" />
      <p>For the snake, with two relu hidden layers and a linear output, the whole network is one nested function:</p>
      <CourseFormula :expr="T.composed" :decode="D.composed" />
      <p>This is the <strong>forward pass</strong>: run the input through every layer, left to right, keeping every intermediate output (backpropagation will need them).</p>

      <h3>The snake network, counted</h3>
      <table>
        <thead><tr><th>layer</th><th class="num">inputs n</th><th class="num">neurons m</th><th class="num">weights m·n</th><th class="num">biases m</th><th class="num">parameters</th></tr></thead>
        <tbody>
          <tr v-for="l in layers" :key="l.name"><td>{{ l.name }}</td><td class="num">{{ l.n }}</td><td class="num">{{ l.m }}</td><td class="num">{{ l.m * l.n }}</td><td class="num">{{ l.m }}</td><td class="num">{{ l.params }}</td></tr>
          <tr><td><strong>total</strong></td><td /><td /><td /><td /><td class="num"><strong>{{ totalParams }}</strong></td></tr>
        </tbody>
      </table>
      <p>Everything the snake "knows" is in these {{ totalParams }} numbers. Learning means nothing more than changing them.</p>

      <h3>Where the first weights come from</h3>
      <p>
        If every weight started at 0, every neuron in a layer would compute the same sum, get the same gradient, and stay identical forever.
        Random starting weights break that <em>symmetry</em>. Their size matters too: with <em>n</em> inputs, a sum adds up <em>n</em> terms, so
        weights must shrink as <em>n</em> grows or the sums explode (or vanish) layer after layer. This project draws them uniformly, scaled by the
        number of inputs, a variant of He initialisation for relu:
      </p>
      <CourseFormula :expr="T.he" :decode="D.he" />

      <div class="callout">
        <span class="title">One example at a time vs. batches</span>
        <p>
          The code here pushes one example through at a time, because it's easiest to read. Libraries like PyTorch stack <em>B</em> examples as
          rows of a matrix and do them all in one multiplication. Same maths, just faster on a GPU:
        </p>
        <CourseFormula :expr="T.batch" :decode="D.batch" />
      </div>
    </CourseSection>

    <CourseSection kind="code" title="Building and running the layers">
      <p>Each layer's number of inputs is the previous layer's number of neurons; that's how the builder chains them:</p>
      <CourseCode name="networkBuild" />
      <p>The weights start small and random, scaled by the number of inputs:</p>
      <CourseCode name="denseInit" :highlight="['const scale = Math.sqrt(2 / inputCount)', '(random() * 2 - 1) * scale']" />
      <p>And the forward pass of the whole network is a loop: every layer's output becomes the next layer's input. It returns every layer's output, input first:</p>
      <CourseCode name="networkForward" :highlight="['outputs.push(layer.forward(outputs.at(-1)!))']" />
    </CourseSection>

    <CourseSection kind="replay" title="One forward pass of the snake">
      <p>
        The 11 sensor values go in on the left; 24 and 16 hidden values follow; 3 Q-values come out on the right.
        <template v-if="explanation">For this move: <span class="live">{{ explanation.qValues.map((q, i) => `${run?.actionLabels[i]} ${q.toFixed(2)}`).join(' · ') }}</span>.</template>
      </p>
      <CourseReplay :focus="{ layers: (run?.sizes ?? [0, 0, 0, 0]).map((_, l) => l) }" />
    </CourseSection>

    <CourseSection kind="lab" title="Inside the matrices">
      <p>
        The real weight matrices of the snake network for the selected move. Each square is a weight (blue positive, pink negative); the bars on the
        right are each neuron's sum <CourseTex expr="z" /> and output <CourseTex expr="a" />. Click a row to see that neuron's dot product written out.
      </p>
      <CourseLabForward />
    </CourseSection>
  </div>
</template>
