<script setup lang="ts">
import { GRADIENTS as D } from '../../../course/decoders/part2'
const T = {
  derivative: String.raw`f'(x) = \lim_{h \to 0} \frac{f(x + h) - f(x)}{h}`,
  example: String.raw`f(w) = w^2 \;\Rightarrow\; \frac{(w+h)^2 - w^2}{h} = \frac{2wh + h^2}{h} = 2w + h \;\xrightarrow{h \to 0}\; 2w`,
  partial: String.raw`\frac{\partial L}{\partial w_i} = \lim_{h \to 0} \frac{L(w_1, \dots, w_i + h, \dots, w_n) - L(w_1, \dots, w_n)}{h}`,
  gradient: String.raw`\nabla L = \left( \frac{\partial L}{\partial w_1}, \frac{\partial L}{\partial w_2}, \dots, \frac{\partial L}{\partial w_n} \right)`,
  linear: String.raw`L(\mathbf{w} + \Delta\mathbf{w}) \approx L(\mathbf{w}) + \nabla L \cdot \Delta\mathbf{w}`,
  chain1: String.raw`\frac{d}{dx} f\bigl(g(x)\bigr) = f'\bigl(g(x)\bigr)\, g'(x) \qquad\text{or}\qquad \frac{dL}{dx} = \frac{dL}{dg}\,\frac{dg}{dx}`,
  chainNeuron: String.raw`z = w x + b, \quad a = f(z), \quad L = \ell(a) \qquad\Longrightarrow\qquad \frac{\partial L}{\partial w} = \frac{\partial L}{\partial a} \cdot \frac{\partial a}{\partial z} \cdot \frac{\partial z}{\partial w} = \ell'(a)\; f'(z)\; x`,
  bias: String.raw`\frac{\partial L}{\partial b} = \ell'(a)\; f'(z) \cdot 1`,
  paths: String.raw`\frac{\partial L}{\partial x} = \sum_{j} \frac{\partial L}{\partial z_j}\,\frac{\partial z_j}{\partial x}`,
  central: String.raw`f'(x) \approx \frac{f(x + \varepsilon) - f(x - \varepsilon)}{2\varepsilon}`,
  taylor: String.raw`f(x \pm \varepsilon) = f(x) \pm \varepsilon f'(x) + \tfrac{\varepsilon^2}{2} f''(x) \pm \tfrac{\varepsilon^3}{6} f'''(x) + \dots`,
  error: String.raw`\frac{f(x + \varepsilon) - f(x - \varepsilon)}{2\varepsilon} = f'(x) + \underbrace{\tfrac{\varepsilon^2}{6} f'''(x) + \dots}_{\text{error } O(\varepsilon^2)}`,
}
</script>

<template>
  <div>
    <CourseSection kind="theory" title="Which way is downhill?">
      <p>
        We have a loss <CourseTex expr="L" /> that depends on 739 parameters (696 weights and 43 biases). To lower it we need to know, for every weight: if I nudge this weight up a tiny bit,
        does the loss go up or down, and how fast? That's exactly what a derivative measures.
      </p>

      <h3>The derivative</h3>
      <CourseFormula :expr="T.derivative" :decode="D.derivative" />
      <p>It's the slope of <em>f</em> at <em>x</em>: how much the output changes per unit of input, for a very small change. For example:</p>
      <CourseFormula :expr="T.example" :decode="D.example" />

      <h3>Partial derivatives and the gradient</h3>
      <p>The loss has many inputs (all the weights). A <strong>partial derivative</strong> nudges one of them and keeps all others fixed:</p>
      <CourseFormula :expr="T.partial" :decode="D.partial" />
      <p>Collect them all in one vector and you have the <strong>gradient</strong>:</p>
      <CourseFormula :expr="T.gradient" :decode="D.gradient" />
      <p>
        The gradient points in the direction in which the loss <em>increases</em> fastest. For a small change of the weights, the loss changes by about the
        dot product of the gradient and the change:
      </p>
      <CourseFormula :expr="T.linear" :decode="D.linear" />
      <p>So stepping against the gradient, <CourseTex expr="\Delta\mathbf{w} = -\eta \nabla L" />, lowers the loss. That's lesson 7. First we need the gradient itself.</p>

      <h3>The chain rule</h3>
      <p>A network is functions inside functions. The chain rule says how to differentiate such a chain: multiply the derivatives of each link.</p>
      <CourseFormula :expr="T.chain1" :decode="D.chain1" />
      <p>For one neuron followed by a loss, there are three links, from the weight to the loss:</p>
      <CourseFormula :expr="T.chainNeuron" :decode="D.chainNeuron" />
      <p>
        Read it right to left: the weight changes the sum by <CourseTex expr="x" /> per unit, the sum changes the output by the activation's slope
        <CourseTex expr="f'(z)" />, and the output changes the loss by <CourseTex expr="\ell'(a)" />. The bias is the same, except
        <CourseTex expr="\partial z / \partial b = 1" />:
      </p>
      <CourseFormula :expr="T.bias" :decode="D.bias" />
      <p>
        One more rule is needed for networks: when a value feeds into <em>several</em> places (an input goes to every neuron of the next layer), its
        effects add up over all paths:
      </p>
      <CourseFormula :expr="T.paths" :decode="D.paths" />
      <p>Those two ideas, multiply along a chain and add over paths, are all of backpropagation.</p>

      <h3>Checking a gradient by nudging</h3>
      <p>
        There's a slow but foolproof way to get a derivative: actually nudge the input and measure. The <em>central difference</em> nudges both ways:
      </p>
      <CourseFormula :expr="T.central" :decode="D.central" />
      <p>Why both ways? Expand with Taylor's series:</p>
      <CourseFormula :expr="T.taylor" :decode="D.taylor" />
      <p>Subtracting the two cancels every even term, including the large <CourseTex expr="\varepsilon^2" /> one:</p>
      <CourseFormula :expr="T.error" :decode="D.error" />
      <p>
        With <CourseTex expr="\varepsilon = 10^{-6}" /> the error is around <CourseTex expr="10^{-12}" />. It's far too slow for training (two forward passes
        <em>per weight</em>), but perfect for testing that a hand-written backward pass is correct. That's called <strong>gradient checking</strong>.
      </p>
    </CourseSection>

    <CourseSection kind="code" title="Gradient checking in the project's tests">
      <p>
        Every layer and loss in the project is tested this way. The test runs backpropagation once, then nudges every single weight up and down,
        and demands the two answers agree:
      </p>
      <CourseCode name="gradientCheck" :highlight="['weights[i] = w + 1e-6', 'weights[i] = w - 1e-6', 'const numeric = (plus - minus) / 2e-6', 'expect(Math.abs(numeric - analytic))']" />
      <p>
        It runs for relu, sigmoid, tanh, and softmax with cross-entropy. If you change a backward pass and get a sign or a factor wrong, this test fails immediately.
        Run it with <code>npx vitest run -t "numerical gradients"</code>.
      </p>
    </CourseSection>

    <CourseSection kind="lab" title="Three ways to the same gradient">
      <p>
        The smallest network that needs the chain rule: one sigmoid neuron and one linear neuron, <CourseTex expr="L = \tfrac12 (w_2\,\sigma(w_1 x) - t)^2" />.
        The gradient is computed by the chain rule written out, by nudging, and by the project's real <code>network.backward()</code>. Move the sliders:
        they always agree.
      </p>
      <CourseLabChainRule />
      <p>Things to try:</p>
      <ul>
        <li>Make <CourseTex expr="w_1 x" /> large (say 3 × 3). The sigmoid saturates, <CourseTex expr="a(1-a)" /> goes to almost 0, and so does <CourseTex expr="\partial L / \partial w_1" />: a vanishing gradient.</li>
        <li>Set <CourseTex expr="x = 0" />: <CourseTex expr="\partial L/\partial w_1 = 0" />. A weight on an input that is 0 can't be blamed for anything.</li>
        <li>Make the output hit the target exactly: every gradient becomes 0. Nothing to learn.</li>
      </ul>
    </CourseSection>
  </div>
</template>
