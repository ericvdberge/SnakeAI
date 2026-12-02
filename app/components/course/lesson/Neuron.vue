<script setup lang="ts">
import { NEURON as D } from '../../../course/decoders/part1'
const { explanation } = useCourseReplay()
const neuron = computed(() => explanation.value?.neurons[0] ?? null)

const T = {
  sum: String.raw`z \;=\; \sum_{i=1}^{n} w_i\,x_i \;+\; b \;=\; \mathbf{w}\cdot\mathbf{x} + b`,
  act: String.raw`a \;=\; f(z)`,
  vectors: String.raw`\mathbf{x} = \begin{pmatrix} x_1 \\ \vdots \\ x_n \end{pmatrix},\quad \mathbf{w} = \begin{pmatrix} w_1 \\ \vdots \\ w_n \end{pmatrix},\quad b \in \mathbb{R}`,
  plane: String.raw`\{\, \mathbf{x} \;:\; \mathbf{w}\cdot\mathbf{x} + b = 0 \,\}`,
  distance: String.raw`\text{signed distance}(\mathbf{x}) = \frac{\mathbf{w}\cdot\mathbf{x} + b}{\lVert \mathbf{w} \rVert}`,
  binary: String.raw`z = b + \sum_{i \,:\, x_i = 1} w_i`,
}

const liveTex = computed(() => {
  const n = neuron.value
  if (!n) return ''
  const terms = n.terms.map(t => `${t.weight.toFixed(2)}`).join(' + ')
  const rest = n.restCount ? ` + ${n.rest.toFixed(2)}` : ''
  return String.raw`z_{${n.neuron + 1}} = \underbrace{${n.bias.toFixed(2)}}_{b} + ${terms}${rest} = ${n.sum.toFixed(3)} \;\Rightarrow\; a = \operatorname{relu}(z) = ${n.output.toFixed(3)}`
})
</script>

<template>
  <div>
    <CourseSection kind="theory" title="From biology to a formula">
      <p>
        A biological neuron collects electrical signals from other neurons, and if the total is strong enough it fires a signal of its own.
        The artificial neuron keeps only the arithmetic of that idea: it takes some numbers in, weighs each one, adds them up, and decides how strongly to respond.
      </p>
      <p>A neuron with <em>n</em> inputs has <em>n</em> <strong>weights</strong> and one <strong>bias</strong>:</p>
      <CourseFormula :expr="T.vectors" :decode="D.vectors" />
      <p>It computes two things. First the <strong>weighted sum</strong> (also called the pre-activation):</p>
      <CourseFormula :expr="T.sum" :decode="D.sum" />
      <p>and then its <strong>output</strong> (the activation), by passing the sum through an activation function <em>f</em>:</p>
      <CourseFormula :expr="T.act" :decode="D.act" />
      <ul>
        <li><strong>A weight</strong> <CourseTex expr="w_i" /> says how much input <CourseTex expr="x_i" /> matters, and in which direction: a large positive weight makes that input push the sum up strongly, a negative weight pushes it down.</li>
        <li><strong>The bias</strong> <CourseTex expr="b" /> is the sum when all inputs are 0. It shifts the neuron's threshold: with a negative bias the inputs have to work harder before the neuron becomes active.</li>
        <li><strong>The activation</strong> <CourseTex expr="f" /> shapes the sum into an output. The next lesson is all about it; for now, think of relu: <CourseTex expr="f(z) = \max(0, z)" />, so negative sums become 0.</li>
      </ul>

      <h3>The geometric view: a neuron draws a line</h3>
      <p>The inputs where the sum is exactly zero form a <em>hyperplane</em>:</p>
      <CourseFormula :expr="T.plane" :decode="D.plane" />
      <p>
        With 2 inputs that's a straight line, with 3 a flat plane, with 11 (the snake) an 11-dimensional "plane". The weight vector
        <CourseTex expr="\mathbf{w}" /> is perpendicular to it, and the bias moves it away from the origin. On one side <CourseTex expr="z > 0" />,
        on the other <CourseTex expr="z < 0" />, and how big <CourseTex expr="z" /> gets is proportional to how far you are from the line:
      </p>
      <CourseFormula :expr="T.distance" :decode="D.distance" />
      <p>
        So a single neuron answers one question: <em>"which side of my line is this input on, and how far?"</em>
        Everything a network can do comes from combining many of these simple questions.
      </p>

      <div class="callout key">
        <span class="title">With yes/no inputs it gets even simpler</span>
        <p>
          The snake's sensors are all 0 or 1. Multiplying by 0 removes a weight and multiplying by 1 keeps it, so the sum is just the bias plus
          the weights of the sensors that are switched on:
        </p>
        <CourseFormula :expr="T.binary" :decode="D.binary" />
      </div>
    </CourseSection>

    <CourseSection kind="code" title="The neuron in useDenseLayer">
      <p>
        In this project a neuron isn't its own object: a <em>layer</em> stores the weights of all its neurons as rows, <code>weights[neuron][input]</code>.
        The forward pass is the formula above, once per neuron. The loop adds <code>weight × input</code> to a running sum that starts at the bias:
      </p>
      <CourseCode name="denseForward" :highlight="['let sum = layer.biases[neuron]', 'sum += weights[i]! * inputs[i]!', 'activation.forward(sums)']" />
      <p>
        The activation is applied to the whole list of sums at once (<code>activation.forward(sums)</code>), because one activation function,
        softmax, needs to see all neurons of a layer together. For relu it makes no difference.
      </p>
    </CourseSection>

    <CourseSection kind="replay" title="A real neuron of the snake">
      <p>
        Below is the snake's best game. The highlighted neuron is the most active neuron of the first hidden layer for the selected move.
        These are its real numbers, with the network's weights from the end of that game:
      </p>
      <CourseReplay :focus="neuron ? { layers: [0, 1], neuron: { layer: 1, index: neuron.neuron } } : null" />
      <template v-if="neuron">
        <CourseTex :expr="liveTex" block />
        <table>
          <thead><tr><th>sensor that is on (x = 1)</th><th class="num">its weight w</th><th class="num">w · x</th></tr></thead>
          <tbody>
            <tr v-for="t in neuron.terms" :key="t.label"><td>{{ t.label }}</td><td class="num">{{ t.weight.toFixed(3) }}</td><td class="num">{{ t.product.toFixed(3) }}</td></tr>
            <tr v-if="neuron.restCount"><td>{{ neuron.restCount }} more</td><td class="num">…</td><td class="num">{{ neuron.rest.toFixed(3) }}</td></tr>
            <tr><td>bias b</td><td class="num">{{ neuron.bias.toFixed(3) }}</td><td class="num">{{ neuron.bias.toFixed(3) }}</td></tr>
          </tbody>
        </table>
        <p>
          Pick another move with the slider and watch which sensors switch on and how this neuron's sum changes. Notice that the sensors that are
          off contribute nothing at all, however large their weights are.
        </p>
      </template>
    </CourseSection>

    <CourseSection kind="lab" title="Build a neuron">
      <p>Three inputs, three weights, one bias. Move the sliders and watch the sum, the output and the point on the activation curve.</p>
      <CourseLabNeuron />
      <p>Things to try:</p>
      <ul>
        <li>Set all inputs to 0. The sum is exactly the bias: that's what the bias is for.</li>
        <li>With relu, make the sum negative. The output is 0 no matter how negative: the neuron is "off".</li>
        <li>Flip the sign of a weight: the same input now pushes the sum the other way.</li>
      </ul>
    </CourseSection>
  </div>
</template>
