import type { FormulaDecoder } from '../decoder'

/** Plain-language decoders for the formulas of part 2 (gradients, backprop, gradient descent, training). */
const r = String.raw

export const GRADIENTS: Record<string, FormulaDecoder> = {
  derivative: {
    words: 'The derivative of f at x is its slope there: nudge x by a tiny amount h, see how much f changes, and divide by h. "lim h → 0" means: make the nudge smaller and smaller, until the answer stops changing.',
    symbols: [
      [r`f'(x)`, '"f prime of x": the slope (derivative) of f at x', 'slope'],
      [r`\lim_{h \to 0}`, '"the limit as h goes to 0": use a tinier and tinier h', 'h = 1e-6'],
      [r`f(x + h) - f(x)`, 'how much f changed because of the nudge', 'f(x + h) - f(x)'],
    ],
    code: 'const h = 1e-6\nconst slope = (f(x + h) - f(x)) / h',
    example: ['f(x) = x², x = 3, h = 0.001', 'f(3.001) − f(3) = 9.006001 − 9 = 0.006001', 'divide by h: 6.001, and as h shrinks it becomes exactly 6'],
  },
  example: {
    words: 'Working out the derivative of w² by hand: expand (w + h)², most terms cancel, and dividing by h leaves 2w + h. Let h shrink to 0 and the slope is 2w.',
    symbols: [
      [r`(w + h)^2 = w^2 + 2wh + h^2`, 'multiplying out the brackets', ''],
      [r`\xrightarrow{h \to 0}`, '"becomes, as h goes to 0"', ''],
    ],
    example: ['at w = 3 the slope of w² is 2 × 3 = 6', 'at w = −1 it is −2 (going down)', 'at w = 0 it is 0 (the bottom of the curve)'],
  },
  partial: {
    words: 'With many variables, a partial derivative nudges just one of them (number i) and keeps all others exactly the same. It answers: how sensitive is L to this one weight?',
    symbols: [
      [r`\frac{\partial L}{\partial w_i}`, '"partial L partial w i": the slope of L in the direction of weight i only. Read it as one word, not a division', 'gradients[i]'],
      [r`\partial`, '"partial": a curly d, used when there are several variables', ''],
    ],
    code: 'function partial(L, w, i, h = 1e-6) {\n  const nudged = [...w]\n  nudged[i] += h                 // only weight i changes\n  return (L(nudged) - L(w)) / h\n}',
  },
  gradient: {
    words: 'The gradient is just the list of all partial derivatives: one number per weight. Together they point in the direction in which the loss grows fastest.',
    symbols: [
      [r`\nabla L`, '"nabla L" or "the gradient of L"', 'gradients'],
    ],
    code: 'const gradient = w.map((_, i) => partial(L, w, i))   // one number per weight',
    example: ['L(w₁, w₂) = w₁² + 3·w₂ at (1, 5)', '∂L/∂w₁ = 2·w₁ = 2,  ∂L/∂w₂ = 3', '∇L = [2, 3]'],
  },
  linear: {
    words: 'For a small change of the weights, the loss changes by about the gradient dotted with that change. This is why the gradient is useful: it predicts which change makes the loss go down.',
    symbols: [
      [r`\Delta\mathbf{w}`, '"delta w": a small change of all the weights', 'change'],
      [r`\approx`, 'approximately equal (good for small changes)', ''],
      [r`\nabla L \cdot \Delta\mathbf{w}`, 'gradient dot change: multiply item by item and add', 'dot(gradient, change)'],
    ],
    code: 'const predictedNewLoss = L(w) + dot(gradient, change)',
    example: ['gradient [2, 3], change [−0.1, 0]', 'predicted change in loss: 2 × (−0.1) + 3 × 0 = −0.2', 'the loss goes down by about 0.2'],
  },
  chain1: {
    words: 'The chain rule: for a function inside a function, multiply the slopes of each step. How much L changes per x = (how much L changes per g) × (how much g changes per x).',
    symbols: [
      [r`f\bigl(g(x)\bigr)`, 'f applied to the result of g', 'f(g(x))'],
      [r`\frac{dL}{dg}\,\frac{dg}{dx}`, 'two slopes multiplied: the second form, with names instead of primes', 'dLdg * dgdx'],
    ],
    example: ['g(x) = 3x (slope 3), L(g) = g² (slope 2g)', 'at x = 1: g = 3, so dL/dg = 6', 'dL/dx = 6 × 3 = 18'],
  },
  chainNeuron: {
    words: 'One weight\'s effect on the loss travels through three steps: the weight changes the sum, the sum changes the output, the output changes the loss. Multiply the three slopes. The slope of the sum with respect to the weight is just the input x.',
    symbols: [
      [r`\frac{\partial L}{\partial a}`, 'how the loss changes with the output', "ℓ'(a)"],
      [r`\frac{\partial a}{\partial z}`, 'how the output changes with the sum: the activation\'s slope', "f'(z)"],
      [r`\frac{\partial z}{\partial w}`, 'how the sum changes with the weight: the input x', 'x'],
      [r`\ell`, 'the loss function (a curly l)', 'loss'],
    ],
    code: 'const dLda = lossSlope(a)          // e.g. a − target\nconst dadz = activationSlope(z)    // e.g. 1 if z > 0, else 0\nconst dzdw = x\nconst dLdw = dLda * dadz * dzdw',
    example: ['x = 2, w = 1.5, b = 0: z = 3, a = relu(3) = 3', 'target 1, squared error: ∂L/∂a = 3 − 1 = 2', '∂L/∂w = 2 × 1 × 2 = 4'],
  },
  bias: {
    words: 'The bias is the same chain, except the last step: the bias changes the sum by exactly 1 per unit, so the last factor is 1.',
    symbols: [
      [r`\frac{\partial z}{\partial b} = 1`, 'z = wx + b: raising b by 1 raises z by 1', '1'],
    ],
    code: 'const dLdb = dLda * dadz * 1',
    example: ['same example as above: ∂L/∂b = 2 × 1 × 1 = 2'],
  },
  paths: {
    words: 'When x feeds into several sums (every neuron of the next layer), its total effect on the loss is the sum of its effects along every path.',
    symbols: [
      [r`\sum_{j}`, 'add up over every neuron j that x feeds into', 'for (const j …) total +='],
      [r`\frac{\partial z_j}{\partial x}`, 'how much neuron j\'s sum changes with x: its weight for x', 'W[j][i]'],
    ],
    code: 'let dLdx = 0\nfor (let j = 0; j < neurons; j++) {\n  dLdx += dLdz[j] * W[j][i]   // one path per neuron\n}',
    example: ['x feeds 2 neurons with weights 0.5 and −1', 'their δ (∂L/∂z) are 4 and 1', '∂L/∂x = 4 × 0.5 + 1 × (−1) = 1'],
  },
  central: {
    words: 'A practical way to measure a slope: nudge up a little, nudge down a little, and divide the difference by the total nudge (2ε).',
    symbols: [
      [r`\varepsilon`, 'epsilon: a tiny number, like 0.000001', 'eps'],
    ],
    code: 'const eps = 1e-6\nconst slope = (f(x + eps) - f(x - eps)) / (2 * eps)',
    example: ['f(x) = x², x = 3, ε = 0.01', '(9.0601 − 8.9401) / 0.02 = 0.12 / 0.02', '= 6.0, exactly right (the central difference is exact for x²)'],
  },
  taylor: {
    words: 'Taylor\'s series: near x, any smooth function looks like its value, plus its slope times the step, plus a curvature term, plus smaller and smaller terms. "±" means: write it once with + and once with −.',
    symbols: [
      [r`f'(x), f''(x), f'''(x)`, 'the slope, the slope of the slope (curvature), and so on', ''],
      [r`\pm`, '"plus or minus": two formulas in one, one for x + ε and one for x − ε', ''],
      [r`\dots`, 'more terms, ever smaller for a tiny ε', ''],
    ],
  },
  error: {
    words: 'Subtract the two Taylor series and divide by 2ε: the value terms and the curvature terms cancel, leaving the slope plus a tiny error that shrinks with ε². With ε = 0.000001 the error is about 0.000000000001.',
    symbols: [
      [r`O(\varepsilon^2)`, '"big O of epsilon squared": an error about as big as ε × ε', ''],
      [r`\underbrace{\dots}_{\text{error}}`, 'the brace names the part above it', ''],
    ],
  },
}

export const BACKPROP: Record<string, FormulaDecoder> = {
  setup: {
    words: 'One layer, the way backprop sees it. Forward, it received inputs a_in and computed sums z and outputs a. Backward, the layer after hands it g: how the loss changes with each of its outputs.',
    symbols: [
      [r`\mathbf{a}^{\text{in}}`, 'the inputs this layer received in the forward pass', 'layer.inputs'],
      [r`\mathbf{a}`, 'the outputs it produced', 'layer.outputs'],
      [r`\mathbf{g} = \frac{\partial L}{\partial \mathbf{a}}`, 'given: how the loss changes with each output', 'dOutputs'],
    ],
  },
  delta: {
    words: 'Step 1: multiply each output\'s gradient by the activation\'s slope at that neuron. The result δ (delta) says how the loss changes with each neuron\'s sum. ⊙ means "multiply item by item".',
    symbols: [
      [r`\boldsymbol{\delta}`, 'delta: the error signal, one number per neuron', 'dSums'],
      [r`\odot`, 'item-by-item multiplication', 'a.map((ai, i) => ai * b[i])'],
      [r`f'(z_n)`, 'the activation\'s slope at neuron n (for relu: 1 or 0)', 'z[n] > 0 ? 1 : 0'],
    ],
    code: 'const dSums = dOutputs.map((g, n) => g * (outputs[n] > 0 ? 1 : 0))   // relu',
    example: ['g = [2, −1, 3], relu outputs = [0.5, 0, 1.2]', 'slopes = [1, 0, 1]', 'δ = [2, 0, 3]: neuron 2 was off, so it gets no blame'],
  },
  dW: {
    words: 'Step 2: the gradient of a weight is the δ of its neuron times the input it multiplied. As a table: δ (one per row) times the inputs (one per column), an "outer product".',
    symbols: [
      [r`\frac{\partial L}{\partial W_{ni}}`, 'how the loss changes with the weight from input i to neuron n', 'weightGradients[n][i]'],
      [r`\delta_n\, a^{\text{in}}_i`, 'neuron n\'s delta times input i', 'dSums[n] * inputs[i]'],
      [r`(\mathbf{a}^{\text{in}})^{\top}`, 'the input list laid sideways (as a row)', ''],
    ],
    code: 'for (let n = 0; n < neurons; n++)\n  for (let i = 0; i < inputs.length; i++)\n    weightGradients[n][i] += dSums[n] * inputs[i]',
    example: ['δ = [0.5, 0], inputs = [2, 4]', 'row 1: 0.5 × 2 = 1, 0.5 × 4 = 2', 'row 2: 0 × 2 = 0, 0 × 4 = 0  →  [[1, 2], [0, 0]]'],
  },
  db: {
    words: 'The gradient of each bias is just its neuron\'s δ, because a bias adds straight into the sum.',
    symbols: [[r`\frac{\partial L}{\partial \mathbf{b}}`, 'how the loss changes with each bias', 'biasGradients']],
    code: 'for (let n = 0; n < neurons; n++) biasGradients[n] += dSums[n]',
  },
  dIn: {
    words: 'Step 3: each input fed every neuron of the layer, each through its own weight. So its blame is the sum over all neurons of δ × weight. As a whole: the transposed weight table times δ. This is the g for the layer before.',
    symbols: [
      [r`\sum_n \delta_n W_{ni}`, 'add up over every neuron n: its delta times its weight for input i', 'for (n …) total += dSums[n] * W[n][i]'],
      [r`W^{\top}\boldsymbol{\delta}`, 'the same, as "W transposed times delta"', ''],
    ],
    code: 'const dInputs = inputs.map((_, i) => {\n  let total = 0\n  for (let n = 0; n < neurons; n++) total += dSums[n] * W[n][i]\n  return total\n})',
    example: ['δ = [2, 1], W = [[0.5, 1], [−1, 3]]', 'input 1: 2 × 0.5 + 1 × (−1) = 0', 'input 2: 2 × 1 + 1 × 3 = 5  →  dInputs = [0, 5]'],
  },
  outer: {
    words: 'The outer product written out: a table where row n, column i holds δ_n × a_i. Every weight gets "its neuron\'s error times its input".',
    symbols: [[r`\delta_n a_i`, 'neuron n\'s delta times input i', 'dSums[n] * inputs[i]']],
  },
  start: {
    words: 'Where it all starts: the gradient at the very end of the network comes from the loss. For squared error that\'s "prediction minus target".',
    symbols: [
      [r`\mathbf{g}^{(L)}`, 'the g of the last layer (L = the last layer here)', 'dOutputs of the last layer'],
      [r`\hat{\mathbf{y}} - \mathbf{t}`, 'prediction minus target, item by item', 'y.map((yi, i) => yi - t[i])'],
    ],
  },
}

export const DESCENT: Record<string, FormulaDecoder> = {
  update: {
    words: 'Gradient descent in one line: every parameter becomes itself minus a small step (η) times its gradient. "Minus" because the gradient points uphill and we want to go down.',
    symbols: [
      [r`\boldsymbol{\theta}`, 'theta: all weights and biases together', 'all parameters'],
      [r`\leftarrow`, 'becomes (an assignment)', '='],
      [r`\eta`, 'eta: the learning rate, the step size', 'learningRate'],
      [r`\nabla_{\boldsymbol{\theta}} L`, 'the gradient of the loss for every parameter', 'gradients'],
    ],
    code: 'for (let i = 0; i < params.length; i++) {\n  params[i] = params[i] - learningRate * gradients[i]\n}',
    example: ['weight 0.5, gradient 2, η = 0.1', '0.5 − 0.1 × 2 = 0.3'],
  },
  perWeight: {
    words: 'The same update, written for one weight and one bias: each moves a little against its own gradient.',
    symbols: [
      [r`W_{ni}`, 'the weight from input i to neuron n', 'weights[n][i]'],
      [r`b_n`, 'the bias of neuron n', 'biases[n]'],
    ],
    code: 'weights[n][i] -= learningRate * weightGradients[n][i]\nbiases[n]     -= learningRate * biasGradients[n]',
  },
  why: {
    words: 'Why this lowers the loss: plug the step into the "small change" formula from lesson 5. The change in loss becomes −η times the gradient dotted with itself, which is −η times a sum of squares: never positive. So for a small enough η, the loss goes down.',
    symbols: [
      [r`\nabla L \cdot \nabla L = \lVert \nabla L \rVert^2`, 'the gradient dotted with itself: the sum of the squares of its items', 'sum of g[i] ** 2'],
      [r`<`, 'is smaller than', '<'],
    ],
    example: ['gradient [2, 3], η = 0.01', 'sum of squares: 4 + 9 = 13', 'the loss goes down by about 0.01 × 13 = 0.13'],
  },
  quad: {
    words: 'For a simple bowl-shaped loss with its bottom at w*, one step of gradient descent multiplies the distance to the bottom by the same factor every time: 1 − η·c, where c is how steep the bowl is.',
    symbols: [
      [r`w^\ast`, '"w star": the best weight, at the bottom of the bowl', 'bestW'],
      ['c', 'the curvature: how steep the bowl is', 'c'],
      [r`(1 - \eta c)`, 'the factor the distance is multiplied by each step', '1 - lr * c'],
    ],
    code: 'let distance = w - bestW\nfor (let step = 0; step < 10; step++) distance *= (1 - lr * c)',
    example: ['c = 1, η = 0.5: factor 0.5, the distance halves each step', 'η = 1: factor 0, one step lands on the bottom', 'η = 2.5: factor −1.5, it grows and flips sign each step: diverges'],
  },
  converge: {
    words: 'The distance only shrinks if that factor is between −1 and 1. Worked out, that means the learning rate must be between 0 and 2 divided by the curvature.',
    symbols: [
      [r`|1 - \eta c| < 1`, 'the size of the factor (ignoring its sign) is below 1', 'Math.abs(1 - lr * c) < 1'],
      [r`\iff`, '"if and only if": both sides say the same thing', ''],
    ],
    example: ['curvature c = 1  →  η must stay below 2', 'curvature c = 10  →  η must stay below 0.2'],
  },
  sgd: {
    words: 'Mini-batch SGD: instead of the gradient over the whole dataset, average the gradients of a random batch of B examples. On average it points the right way, just with some noise.',
    symbols: [
      [r`\mathbf{g}`, 'the averaged gradient of the batch', 'gradient / batchSize'],
      [r`\mathbb{E}[\mathbf{g}]`, 'the expected value: what g would be on average over many random batches', ''],
      [r`\nabla \mathcal{L}`, 'the "true" gradient over the whole dataset', ''],
    ],
    code: 'let g = zeros()\nfor (const example of batch) g = add(g, gradientOf(example))\ng = g.map(v => v / batch.length)',
  },
}

export const TRAINING: Record<string, FormulaDecoder> = {
  epoch: {
    words: 'How many weight updates happen in one pass over the data: the number of examples divided by the batch size, rounded up (the last batch is smaller but still counts).',
    symbols: [
      [r`\lceil \dots \rceil`, '"ceiling": round up to a whole number', 'Math.ceil(…)'],
      ['N', 'the number of examples', 'examples.length'],
      ['B', 'the batch size', 'batchSize'],
    ],
    code: 'const updatesPerEpoch = Math.ceil(examples.length / batchSize)   // 300 / 32 → 10',
  },
  params: {
    words: 'Counting the network\'s parameters: each layer has (inputs × neurons) weights plus one bias per neuron. 2 → 32 → 32 → 3 adds up to 1251.',
    symbols: [[r`\underbrace{\dots}_{96}`, 'the number under the brace is the result of the part above', '']],
    code: 'const sizes = [2, 32, 32, 3]\nlet params = 0\nfor (let l = 1; l < sizes.length; l++) params += sizes[l - 1] * sizes[l] + sizes[l]\n// 96 + 1056 + 99 = 1251',
  },
}
