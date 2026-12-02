<script setup lang="ts">
import { BACKPROP as D } from '../../../course/decoders/part2'
const { explanation, run } = useCourseReplay()

const T = {
  setup: String.raw`\mathbf{z} = W\mathbf{a}^{\text{in}} + \mathbf{b}, \qquad \mathbf{a} = f(\mathbf{z}), \qquad \mathbf{g} = \frac{\partial L}{\partial \mathbf{a}} \;\;\text{(given by the layer after)}`,
  delta: String.raw`\boldsymbol{\delta} = \frac{\partial L}{\partial \mathbf{z}} = \mathbf{g} \odot f'(\mathbf{z}) \qquad\bigl(\delta_n = g_n\, f'(z_n)\bigr)`,
  dW: String.raw`\frac{\partial L}{\partial W_{ni}} = \frac{\partial L}{\partial z_n}\frac{\partial z_n}{\partial W_{ni}} = \delta_n\, a^{\text{in}}_i \qquad\Longrightarrow\qquad \frac{\partial L}{\partial W} = \boldsymbol{\delta}\,(\mathbf{a}^{\text{in}})^{\top}`,
  db: String.raw`\frac{\partial L}{\partial \mathbf{b}} = \boldsymbol{\delta}`,
  dIn: String.raw`\frac{\partial L}{\partial a^{\text{in}}_i} = \sum_{n} \frac{\partial L}{\partial z_n}\frac{\partial z_n}{\partial a^{\text{in}}_i} = \sum_n \delta_n W_{ni} \qquad\Longrightarrow\qquad \frac{\partial L}{\partial \mathbf{a}^{\text{in}}} = W^{\top}\boldsymbol{\delta}`,
  outer: String.raw`\boldsymbol{\delta}\,(\mathbf{a}^{\text{in}})^{\top} = \begin{pmatrix} \delta_1 a_1 & \delta_1 a_2 & \cdots \\ \delta_2 a_1 & \delta_2 a_2 & \cdots \\ \vdots & & \ddots \end{pmatrix}`,
  start: String.raw`\mathbf{g}^{(L)} = \frac{\partial L}{\partial \hat{\mathbf{y}}} = \hat{\mathbf{y}} - \mathbf{t}`,
}

const algorithm = [
  'Forward pass: compute and remember every layer\'s input and output.',
  'Start at the loss: g = ∂L/∂ŷ (for squared error: ŷ − t).',
  'For each layer, from the last to the first: δ = g ⊙ f′(z), then ∂L/∂W = δ aᵀ, ∂L/∂b = δ, and g ← Wᵀ δ for the layer before.',
  'Hand all ∂L/∂W and ∂L/∂b to the optimizer.',
]

const outputDelta = computed(() => {
  const e = explanation.value
  if (!e) return null
  const out = e.backward.at(-1)!
  return { value: out.dSums[e.action]!, action: run.value?.actionLabels[e.action] }
})
const blamed = computed(() => explanation.value?.backward.slice(0, -1).map((b, l) => ({ layer: l + 1, nonZero: b.dSums.filter(d => d !== 0).length, total: b.dSums.length })) ?? [])
const allLayers = computed(() => (run.value?.sizes ?? [0, 0, 0, 0]).map((_, l) => l))
</script>

<template>
  <div>
    <CourseSection kind="theory" title="The chain rule, organised by layer">
      <p>
        Backpropagation is the chain rule from the previous lesson, applied to a whole network in a smart order: from the loss backwards, one layer
        at a time, reusing everything computed for the layer after. Each layer only has to answer one question: <em>given how the loss changes with my
        outputs, how does it change with my weights, my bias and my inputs?</em>
      </p>
      <p>Take one layer. It received <CourseTex expr="\mathbf{a}^{\text{in}}" /> in the forward pass, and from the layer after it gets <CourseTex expr="\mathbf{g}" />:</p>
      <CourseFormula :expr="T.setup" :decode="D.setup" />

      <h3>Step 1 · through the activation: δ</h3>
      <p>Each output depends only on its own sum (for element-wise activations), so the chain rule gives one multiplication per neuron:</p>
      <CourseFormula :expr="T.delta" :decode="D.delta" />
      <p>
        <CourseTex expr="\boldsymbol{\delta}" /> ("delta", the <em>error signal</em>) is how the loss changes with each neuron's sum. With relu,
        <CourseTex expr="f'(z)" /> is 1 or 0, so an inactive neuron gets <CourseTex expr="\delta = 0" />: no blame, no learning, for this example.
      </p>

      <h3>Step 2 · the weights: δ times the input</h3>
      <p>Weight <CourseTex expr="W_{ni}" /> only appears in neuron <em>n</em>'s sum, multiplied by input <em>i</em>, so:</p>
      <CourseFormula :expr="T.dW" :decode="D.dW" />
      <p>That's an <em>outer product</em>: one row per neuron, one column per input. A weight gets a gradient only if <em>both</em> its neuron had an error and its input was non-zero.</p>
      <CourseFormula :expr="T.outer" :decode="D.outer" />
      <p>The bias is added straight into the sum (<CourseTex expr="\partial z_n / \partial b_n = 1" />), so:</p>
      <CourseFormula :expr="T.db" :decode="D.db" />

      <h3>Step 3 · pass it back: Wᵀδ</h3>
      <p>Every input fed <em>every</em> neuron of this layer, so its blame adds up over all of them (the "sum over paths" rule):</p>
      <CourseFormula :expr="T.dIn" :decode="D.dIn" />
      <p>
        This vector is exactly the <CourseTex expr="\mathbf{g}" /> the previous layer needs. Hand it back and repeat. The very first <CourseTex expr="\mathbf{g}" />
        comes from the loss:
      </p>
      <CourseFormula :expr="T.start" :decode="D.start" />

      <h3>The algorithm</h3>
      <ol>
        <li v-for="step in algorithm" :key="step">{{ step }}</li>
      </ol>

      <div class="callout key">
        <span class="title">Why this matters: the cost</span>
        <p>
          Gradient checking needs two forward passes <em>per weight</em>: for the snake's 739 parameters, 1478 passes per example. Backpropagation gets
          every gradient in one backward pass, about as expensive as one forward pass, because each layer reuses <CourseTex expr="W^{\top}\boldsymbol{\delta}" />
          from the layer after instead of starting the chain rule over. That trick is what makes training networks with millions of weights possible.
        </p>
      </div>
    </CourseSection>

    <CourseSection kind="code" title="The three steps in useDenseLayer.backward">
      <p>The comments number the same three steps. Step 1 calls the activation's backward; steps 2 and 3 are loops that follow the formulas exactly:</p>
      <CourseCode
        name="denseBackward"
        :highlight="['const dSums = activation.backward(layer.outputs, dOutputs)', 'layer.biasGradients[neuron]! += dSum', 'layer.weightGradients[neuron]![i]! += dSum * input', 'total + dSum * layer.weights[neuron]![i]!']"
      />
      <p>
        Gradients are <em>added</em> (<code>+=</code>), not overwritten: over a batch, every example adds its share, and the optimizer divides by the batch size.
        The network just calls each layer's backward, last layer first:
      </p>
      <CourseCode name="networkBackward" :highlight="['d = layers[i]!.backward(d)']" />
    </CourseSection>

    <CourseSection kind="replay" title="The error flowing back through the snake network">
      <p>The orange stream is the error signal travelling from the output back towards the sensors, for the selected move.</p>
      <CourseReplay :focus="{ layers: allLayers, backward: true }" board-after />
      <ul v-if="outputDelta">
        <li>
          At the output, only the move that was made has an error: <span class="live">δ = {{ outputDelta.value.toFixed(4) }}</span> on {{ outputDelta.action }},
          and exactly 0 on the other two.
        </li>
        <li v-for="b in blamed" :key="b.layer">
          Hidden layer {{ b.layer }}: <span class="live">{{ b.nonZero }} of {{ b.total }}</span> neurons get blame; the others were switched off by relu.
        </li>
      </ul>
    </CourseSection>

    <CourseSection kind="lab" title="Step backwards through the real network">
      <p>
        These are the actual vectors and matrices backpropagation computes for the selected move. Start at step 1 (the output layer) and step backwards.
        Notice how δ is zero wherever relu had switched a neuron off, and how the gradient matrix only lights up where δ ≠ 0 <em>and</em> the input ≠ 0.
      </p>
      <CourseLabBackprop />
    </CourseSection>
  </div>
</template>
