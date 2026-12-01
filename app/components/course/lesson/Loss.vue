<script setup lang="ts">
import { LOSS as D } from '../../../course/decoders/part1'
const { explanation, run } = useCourseReplay()
const out = computed(() => (run.value?.sizes.length ?? 4) - 1)

const T = {
  mse: String.raw`L(\hat{\mathbf{y}}, \mathbf{t}) = \frac12 \sum_{i} (\hat{y}_i - t_i)^2`,
  mseGrad: String.raw`\frac{\partial L}{\partial \hat{y}_i} = \hat{y}_i - t_i`,
  batch: String.raw`\mathcal{L} = \frac{1}{B} \sum_{k=1}^{B} L\bigl(\hat{\mathbf{y}}^{(k)}, \mathbf{t}^{(k)}\bigr)`,
  cce: String.raw`L(\mathbf{p}, c) = -\ln p_c`,
  onehot: String.raw`L = -\sum_i y_i \ln p_i, \qquad \mathbf{y} = (0, \dots, 0, \underbrace{1}_{c}, 0, \dots, 0)`,
  derive1: String.raw`\frac{\partial L}{\partial z_i} = \sum_j \frac{\partial L}{\partial p_j}\frac{\partial p_j}{\partial z_i} = -\frac{1}{p_c}\,\frac{\partial p_c}{\partial z_i} = -\frac{1}{p_c}\,p_c(\delta_{ci} - p_i) = p_i - \delta_{ci}`,
  derive2: String.raw`\frac{\partial L}{\partial \mathbf{z}} = \mathbf{p} - \mathbf{y}`,
}

const lossTex = computed(() => {
  const e = explanation.value
  if (!e) return ''
  const a = e.action
  return String.raw`L = \tfrac12 \bigl(\underbrace{${e.qValues[a]!.toFixed(3)}}_{Q(s,\,${run.value?.actionLabels[a]})} - \underbrace{${e.target[a]!.toFixed(3)}}_{\text{target}}\bigr)^2 = ${e.loss.toFixed(4)}`
})
</script>

<template>
  <div>
    <CourseSection kind="theory" title="One number that says how wrong we are">
      <p>
        To improve a network we need a single number that measures how bad its answer is: the <strong>loss</strong> <CourseTex expr="L" />.
        Learning then becomes a precise goal: change the weights so that <CourseTex expr="L" /> goes down. Two properties matter: <CourseTex expr="L" /> is
        0 (or smallest) for a perfect answer, and it's smooth, so we can take its derivative.
      </p>

      <h3>Squared error: for numbers</h3>
      <p>When the output should be a number (a price, a temperature, a Q-value), compare it with the target <CourseTex expr="\mathbf{t}" /> by squaring the differences:</p>
      <CourseFormula :expr="T.mse" :decode="D.mse" />
      <p>
        Squaring makes every error positive and punishes big errors much more than small ones (twice the error, four times the loss).
        The ½ is a convenience that makes the derivative clean:
      </p>
      <CourseFormula :expr="T.mseGrad" :decode="D.mseGrad" />
      <p>
        That's the first gradient of backpropagation. Its sign tells which way to move: if the output is too high, the gradient is positive and gradient
        descent pushes it down. Over a batch of <em>B</em> examples we average, which turns it into the <em>mean</em> squared error:
      </p>
      <CourseFormula :expr="T.batch" :decode="D.batch" />

      <h3>Cross-entropy: for classes</h3>
      <p>
        When the network picks one of several classes, its softmax output <CourseTex expr="\mathbf{p}" /> is a probability per class. If the right class is
        <CourseTex expr="c" />, the loss only looks at how much probability it gave to <em>that</em> class:
      </p>
      <CourseFormula :expr="T.cce" :decode="D.cce" />
      <p>
        With p = 1 (certain and right) the loss is 0; with p = 0.5 it's 0.69; as p → 0 it shoots to infinity. Written with a one-hot vector
        <CourseTex expr="\mathbf{y}" />, the general form is:
      </p>
      <CourseFormula :expr="T.onehot" :decode="D.onehot" />
      <p>
        Combined with softmax, the gradient with respect to the <em>sums</em> <CourseTex expr="\mathbf{z}" /> becomes beautifully simple. Using the softmax
        Jacobian from the previous lesson:
      </p>
      <CourseFormula :expr="T.derive1" :decode="D.derive1" />
      <CourseFormula :expr="T.derive2" :decode="D.derive2" />
      <p>
        "Predicted probability minus the truth." The project doesn't use this shortcut: it keeps cross-entropy and softmax as separate composables
        and lets backpropagation chain them, and a test checks that the result equals <CourseTex expr="\mathbf{p} - \mathbf{y}" />.
      </p>

      <div class="callout">
        <span class="title">Loss vs. accuracy</span>
        <p>
          Accuracy (the share of right answers) is what people care about, but it's useless for learning: it jumps from right to wrong without any slope
          in between. Loss is smooth, so it can tell the network <em>how</em> to change. We train on the loss and report the accuracy.
        </p>
      </div>
    </CourseSection>

    <CourseSection kind="code" title="Each loss is a forward and a backward">
      <p>Every loss in the project has the same shape: <code>forward</code> gives the number, <code>backward</code> its gradient with respect to the outputs.</p>
      <CourseCode name="mse" :highlight="['0.5 * (output - targets[i]!) ** 2', 'output - targets[i]!']" />
      <CourseCode name="cce" :highlight="['-Math.log(clip(probabilities[correctClass]!))', '-1 / clip(p)']" />
      <p>The <code>clip</code> keeps probabilities a hair away from 0 and 1, so <CourseTex expr="\ln 0 = -\infty" /> can never happen.</p>
    </CourseSection>

    <CourseSection kind="replay" title="The loss of one snake move">
      <p>
        The snake uses squared error on its Q-values. For the selected move the target is the network's own output, with only the move it made corrected
        (lesson 10 explains why). So only that output has an error:
      </p>
      <CourseReplay :focus="explanation ? { layers: [out], neuron: { layer: out, index: explanation.action } } : null" board-after />
      <template v-if="explanation">
        <table>
          <thead><tr><th>move</th><th class="num">output Q</th><th class="num">target</th><th class="num">∂L/∂Q = Q − target</th></tr></thead>
          <tbody>
            <tr v-for="(q, i) in explanation.qValues" :key="i" :class="{ sel: i === explanation.action }">
              <td>{{ run?.actionLabels[i] }}{{ i === explanation.action ? ' (made)' : '' }}</td>
              <td class="num">{{ q.toFixed(3) }}</td>
              <td class="num">{{ explanation.target[i]!.toFixed(3) }}</td>
              <td class="num">{{ (q - explanation.target[i]!).toFixed(3) }}</td>
            </tr>
          </tbody>
        </table>
        <CourseTex :expr="lossTex" block />
      </template>
    </CourseSection>

    <CourseSection kind="lab" title="Losses and their slopes">
      <p>The pink dashed line is the tangent: its slope is the gradient. Move the output and watch the slope flip sign as you pass the target.</p>
      <CourseLabLoss />
    </CourseSection>
  </div>
</template>

<style scoped>
tr.sel td {
  color: var(--gold);
}
</style>
