<script setup lang="ts">
import { ACTIVATIONS as D } from '../../../course/decoders/part1'
const { explanation, run } = useCourseReplay()

const T = {
  collapse: String.raw`W_2\,(W_1 \mathbf{x} + \mathbf{b}_1) + \mathbf{b}_2 \;=\; \underbrace{(W_2 W_1)}_{W'}\,\mathbf{x} \;+\; \underbrace{(W_2 \mathbf{b}_1 + \mathbf{b}_2)}_{\mathbf{b}'}`,
  relu: String.raw`\operatorname{relu}(z) = \max(0, z), \qquad \operatorname{relu}'(z) = \begin{cases} 1 & z > 0 \\ 0 & z < 0 \end{cases}`,
  sigmoid: String.raw`\sigma(z) = \frac{1}{1 + e^{-z}}, \qquad \sigma'(z) = \sigma(z)\bigl(1 - \sigma(z)\bigr) \le \tfrac14`,
  tanh: String.raw`\tanh(z) = \frac{e^{z} - e^{-z}}{e^{z} + e^{-z}} = 2\sigma(2z) - 1, \qquad \tanh'(z) = 1 - \tanh^2(z)`,
  softmax: String.raw`\operatorname{softmax}(\mathbf{z})_i = \frac{e^{z_i}}{\sum_{j} e^{z_j}}, \qquad \sum_i \operatorname{softmax}(\mathbf{z})_i = 1`,
  shift: String.raw`\frac{e^{z_i - c}}{\sum_j e^{z_j - c}} = \frac{e^{-c}\, e^{z_i}}{e^{-c} \sum_j e^{z_j}} = \frac{e^{z_i}}{\sum_j e^{z_j}}`,
  jacobian: String.raw`\frac{\partial p_i}{\partial z_j} = p_i\,(\delta_{ij} - p_j), \qquad \delta_{ij} = \begin{cases} 1 & i = j \\ 0 & i \ne j \end{cases}`,
  softBack: String.raw`\frac{\partial L}{\partial z_i} = \sum_j \frac{\partial L}{\partial p_j}\,\frac{\partial p_j}{\partial z_i} = p_i \Bigl( \frac{\partial L}{\partial p_i} - \sum_j p_j \frac{\partial L}{\partial p_j} \Bigr)`,
}

const zeros = computed(() => {
  const e = explanation.value
  const r = run.value
  if (!e || !r) return []
  return e.activations.slice(1, -1).map((a, l) => ({ layer: l + 1, off: a.filter(v => v === 0).length, total: a.length }))
})
</script>

<template>
  <div>
    <CourseSection kind="theory" title="Why a network needs a bend">
      <p>
        Suppose we stack two layers <em>without</em> an activation function: the first computes <CourseTex expr="W_1\mathbf{x} + \mathbf{b}_1" />,
        the second takes that and computes <CourseTex expr="W_2(\cdot) + \mathbf{b}_2" />. Multiply it out:
      </p>
      <CourseFormula :expr="T.collapse" :decode="D.collapse" />
      <p>
        That's again one matrix and one bias: two linear layers are exactly as powerful as one. No matter how many you stack, the network can
        only draw straight lines (hyperplanes). The <strong>activation function</strong>, a non-linear function applied to every sum, is what lets
        layers build bent, curved decision boundaries out of straight pieces.
      </p>

      <h3>The common activation functions</h3>
      <p>For learning we need two things from each one: the function, and its derivative (slope), which backpropagation uses later.</p>
      <p><strong>ReLU</strong> (rectified linear unit): the default for hidden layers, and what the snake's hidden layers use.</p>
      <CourseFormula :expr="T.relu" :decode="D.relu" />
      <p>
        It's cheap and its slope is a clean 1 for active neurons, so gradients pass through undamped. Its weakness: a neuron whose sum is negative
        for every input outputs 0 and gets slope 0, so it never learns again (a "dead" neuron). At exactly <CourseTex expr="z = 0" /> the derivative is
        undefined; the code uses 0.
      </p>
      <p><strong>Sigmoid</strong> squashes any number into (0, 1), useful as a probability for yes/no outputs:</p>
      <CourseFormula :expr="T.sigmoid" :decode="D.sigmoid" />
      <p>
        Its slope is at most ¼, and almost 0 for large |z| (the neuron "saturates"). Stack many sigmoid layers and backpropagation multiplies many
        of these small slopes together: the gradient vanishes. That's why relu replaced it in hidden layers.
      </p>
      <p><strong>Tanh</strong> is a stretched sigmoid with range (−1, 1), centred on 0:</p>
      <CourseFormula :expr="T.tanh" :decode="D.tanh" />
      <p><strong>Linear</strong> (identity) means no activation: <CourseTex expr="f(z) = z" />, slope 1. The snake's output layer uses it, because a Q-value can be any number, like 3.2 or −9.8.</p>

      <h3>Softmax: probabilities for a whole layer</h3>
      <p>For classification, the last layer should give one probability per class. Softmax turns a vector of sums into exactly that:</p>
      <CourseFormula :expr="T.softmax" :decode="D.softmax" />
      <p>
        <CourseTex expr="e^{z}" /> makes everything positive and exaggerates differences; dividing by the total makes them sum to 1.
        <CourseTex expr="e^{1000}" /> overflows to infinity, so the code first subtracts the largest sum <em>c</em>. That changes nothing, because the factor cancels:
      </p>
      <CourseFormula :expr="T.shift" :decode="D.shift" />
      <p>
        Unlike the others, softmax isn't element-wise: every output depends on every sum, through the shared total. Its derivative is a whole matrix,
        the <em>Jacobian</em>:
      </p>
      <CourseFormula :expr="T.jacobian" :decode="D.jacobian" />
      <p>Backpropagation never builds that matrix. It only needs it multiplied by the incoming gradient, which simplifies to:</p>
      <CourseFormula :expr="T.softBack" :decode="D.softBack" />
    </CourseSection>

    <CourseSection kind="code" title="Forward and backward, side by side">
      <p>
        Every activation in <code>useActivationFunction.ts</code> has a <code>forward</code> (sums → outputs) and a <code>backward</code>
        (how the loss changes with the outputs → how it changes with the sums). Relu's backward is the "1 if active, else 0" rule:
      </p>
      <CourseCode name="relu" :highlight="['Math.max(0, sum)', 'outputs[i]! > 0 ? d : 0']" />
      <p>Sigmoid writes its slope with its own output, <CourseTex expr="y(1-y)" />, so it doesn't need to remember the sum:</p>
      <CourseCode name="sigmoid" :highlight="['d * outputs[i]! * (1 - outputs[i]!)']" />
      <p>And softmax: the stability trick in <code>forward</code>, and the Jacobian-times-gradient formula above in <code>backward</code>:</p>
      <CourseCode name="softmax" :highlight="['const largest = Math.max(...sums)', 'weightedAverage']" />
    </CourseSection>

    <CourseSection kind="replay" title="Relu at work in the snake">
      <p>The hidden layers of the snake network use relu. For the selected move, many of their neurons are exactly 0: switched off.</p>
      <CourseReplay :focus="{ layers: [1, 2] }" />
      <ul v-if="zeros.length">
        <li v-for="z in zeros" :key="z.layer">
          Hidden layer {{ z.layer }}: <span class="live">{{ z.off }} of {{ z.total }}</span> neurons output 0 for this move.
        </li>
      </ul>
      <p>
        That's not a bug, it's the point: different moves switch on different groups of neurons, so the network effectively uses a different
        "sub-network" for different situations. Step through moves and watch the pattern of lit neurons change.
      </p>
    </CourseSection>

    <CourseSection kind="lab" title="Functions and their slopes">
      <p>
        The curves below are computed by the project's own code: <code>forward([z])</code> for the function and <code>backward(outputs, [1])</code> for the slope.
        Move z and compare the slope with the formulas.
      </p>
      <CourseLabActivation />
    </CourseSection>
  </div>
</template>
