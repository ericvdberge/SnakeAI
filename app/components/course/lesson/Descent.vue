<script setup lang="ts">
import { DESCENT as D } from '../../../course/decoders/part2'
const { explanation, run } = useCourseReplay()

const T = {
  update: String.raw`\boldsymbol{\theta} \;\leftarrow\; \boldsymbol{\theta} - \eta\, \nabla_{\boldsymbol{\theta}} L`,
  perWeight: String.raw`W_{ni} \leftarrow W_{ni} - \eta\,\frac{\partial L}{\partial W_{ni}}, \qquad b_n \leftarrow b_n - \eta\,\frac{\partial L}{\partial b_n}`,
  why: String.raw`L(\boldsymbol{\theta} - \eta \nabla L) \;\approx\; L(\boldsymbol{\theta}) - \eta\, \nabla L \cdot \nabla L \;=\; L(\boldsymbol{\theta}) - \eta\, \lVert \nabla L \rVert^2 \;<\; L(\boldsymbol{\theta})`,
  quad: String.raw`L(w) = \tfrac{c}{2}(w - w^\ast)^2 \;\Rightarrow\; w - w^\ast \;\leftarrow\; (1 - \eta c)\,(w - w^\ast)`,
  converge: String.raw`|1 - \eta c| < 1 \iff 0 < \eta < \frac{2}{c}`,
  sgd: String.raw`\mathbf{g} = \frac{1}{B} \sum_{k=1}^{B} \nabla L\bigl(\mathbf{x}^{(k)}, \mathbf{t}^{(k)}\bigr), \qquad \mathbb{E}[\mathbf{g}] = \nabla \mathcal{L}`,
}

const changes = computed(() => {
  const e = explanation.value
  const r = run.value
  if (!e || !r) return []
  const name = (layer: number, i: number) => (layer === 0 ? r.observationLabels[i]! : `h${layer}.${i + 1}`)
  const target = (layer: number, n: number) => (layer === r.weights.length - 1 ? r.actionLabels[n]! : `h${layer + 1}.${n + 1}`)
  return e.topChanges.slice(0, 6).map(c => ({
    label: `${name(c.layer, c.input)} → ${target(c.layer, c.neuron)}`,
    before: c.before,
    gradient: (c.before - c.after) / e.learningRate,
    after: c.after,
  }))
})
const focus = computed(() => {
  const e = explanation.value
  if (!e) return null
  return {
    layers: (run.value?.sizes ?? []).map((_, l) => l),
    connections: e.topChanges.map(c => [c.layer, c.neuron, c.input] as [number, number, number]),
  }
})
</script>

<template>
  <div>
    <CourseSection kind="theory" title="Walking downhill">
      <p>
        Backpropagation gives the gradient <CourseTex expr="\nabla L" />: for every weight, which way makes the loss <em>grow</em>. Gradient descent takes a
        small step the opposite way. Writing all weights and biases together as <CourseTex expr="\boldsymbol{\theta}" />:
      </p>
      <CourseFormula :expr="T.update" :decode="D.update" />
      <p>or, weight by weight, exactly what the code does:</p>
      <CourseFormula :expr="T.perWeight" :decode="D.perWeight" />
      <p>
        <CourseTex expr="\eta" /> (eta) is the <strong>learning rate</strong>, the step size. Why does this lower the loss? From the linear approximation in lesson 5,
        with <CourseTex expr="\Delta\boldsymbol{\theta} = -\eta \nabla L" />:
      </p>
      <CourseFormula :expr="T.why" :decode="D.why" />
      <p>A squared length is never negative, so for a small enough step the loss goes down, unless the gradient is 0, and then we're at the bottom (or a flat spot).</p>

      <h3>How big a step?</h3>
      <p>Take the simplest loss, a parabola with curvature <em>c</em> and its minimum at <CourseTex expr="w^\ast" />. One update multiplies the distance to the minimum by a fixed factor:</p>
      <CourseFormula :expr="T.quad" :decode="D.quad" />
      <p>The distance shrinks only if that factor is smaller than 1 in size:</p>
      <CourseFormula :expr="T.converge" :decode="D.converge" />
      <ul>
        <li><CourseTex expr="\eta \ll 1/c" />: the factor is close to 1, so every step only removes a little of the distance. Safe, but slow.</li>
        <li><CourseTex expr="\eta = 1/c" />: the factor is 0. One step lands exactly on the minimum.</li>
        <li><CourseTex expr="1/c < \eta < 2/c" />: the factor is negative. It overshoots and zig-zags, but still converges.</li>
        <li><CourseTex expr="\eta > 2/c" />: every step lands further away than before. It <strong>diverges</strong>.</li>
      </ul>
      <p>A real network has different curvatures in different directions, so η has to suit the steepest one. That's why picking it is a balancing act.</p>

      <h3>Stochastic gradient descent</h3>
      <p>
        The "true" gradient is the average over the whole dataset, which is expensive. <strong>Mini-batch SGD</strong> estimates it from a random batch of
        <em>B</em> examples:
      </p>
      <CourseFormula :expr="T.sgd" :decode="D.sgd" />
      <p>
        On average it points the right way (its expected value is the true gradient), but each estimate is a bit noisy. That noise is surprisingly useful:
        it shakes the weights out of shallow dips and flat saddle points. The snake agent uses <em>B</em> = 32, the spiral lab too.
      </p>
      <div class="callout">
        <span class="title">Beyond plain SGD</span>
        <p>
          Real projects often use optimizers like <em>momentum</em> or <em>Adam</em>, which remember previous gradients and adapt the step size per weight. They're
          refinements of this same update. This project sticks to plain SGD so you can see every step; an earlier version used Adam, and plain SGD actually
          learned the snake faster here.
        </p>
      </div>
    </CourseSection>

    <CourseSection kind="code" title="The optimizer and the training step">
      <p>The optimizer averages the summed gradients over the batch, takes the step, and clears the gradients for the next batch:</p>
      <CourseCode name="sgd" :highlight="['layer.weightGradients[neuron]![i]! / batchSize', 'weights[i] = weight - learningRate * gradient', 'layer.weightGradients[neuron]![i] = 0']" />
      <p>And <code>train</code> puts all the lessons so far together: forward, loss, backward for every example, then one update:</p>
      <CourseCode name="networkTrain" :highlight="['const outputs = predict(input)', 'totalLoss += loss.forward(outputs, target)', 'backward(loss.backward(outputs, target))', 'optimizer.update(layer, examples.length)']" />
    </CourseSection>

    <CourseSection kind="replay" title="One step on one snake move">
      <p>
        The gold connections are the weights that one gradient-descent step on the selected move changes most (η = {{ explanation?.learningRate }}).
        Most weights barely move: only those with an active input and a blamed neuron change at all.
      </p>
      <CourseReplay :focus="focus" after board-after />
      <table v-if="changes.length">
        <thead><tr><th>connection</th><th class="num">weight before</th><th class="num">gradient</th><th class="num">after = before − η · gradient</th></tr></thead>
        <tbody>
          <tr v-for="c in changes" :key="c.label"><td>{{ c.label }}</td><td class="num">{{ c.before.toFixed(4) }}</td><td class="num">{{ c.gradient.toFixed(4) }}</td><td class="num">{{ c.after.toFixed(4) }}</td></tr>
        </tbody>
      </table>
      <p v-if="explanation">
        {{ explanation.changedCount }} weights move at all. The real agent takes such a step after every move, averaged over 32 moves from its memory at once.
      </p>
    </CourseSection>

    <CourseSection kind="lab" title="Roll the ball">
      <p>
        Gradient descent on a single weight. Step it yourself, or run it. Then find the learning rates where it crawls, where it lands in one jump, where it
        zig-zags, and where it flies off, and compare them with the <CourseTex expr="2/c" /> rule.
      </p>
      <CourseLabDescent />
    </CourseSection>
  </div>
</template>
