import type { FormulaDecoder } from '../decoder'

/** Plain-language decoders for the formulas of part 1 (neuron, activations, forward pass, loss). */
const r = String.raw

export const NEURON: Record<string, FormulaDecoder> = {
  vectors: {
    words: 'This just introduces the ingredients: a list of inputs x, a list of weights w of the same length, and one single number b, the bias.',
    symbols: [
      [r`\mathbf{x}`, 'bold x: the list of inputs (n numbers)', 'inputs'],
      [r`\mathbf{w}`, 'bold w: the list of weights, one per input', 'weights[neuron]'],
      [r`b \in \mathbb{R}`, '"b is a real number": the bias is one plain number', 'biases[neuron]'],
      [r`\vdots`, '"and so on", the items in between', ''],
    ],
    code: 'const x = [x1, x2, /* … */ xn]   // inputs\nconst w = [w1, w2, /* … */ wn]   // weights\nconst b = 0.5                    // bias',
  },
  sum: {
    words: 'Multiply every input by its own weight, add all those products up, and add the bias. The result z is the neuron\'s "sum". The two halves say the same thing: the second is just a shorter way to write the loop.',
    symbols: [
      ['z', 'the result: the neuron\'s sum (before the activation)', 'sum / z'],
      [r`\sum_{i=1}^{n}`, 'a loop: for i = 1 to n, add up what follows', 'for (let i = 0; i < n; i++)'],
      [r`w_i\,x_i`, 'weight number i times input number i', 'w[i] * x[i]'],
      [r`\mathbf{w}\cdot\mathbf{x}`, '"w dot x": the same loop, as one symbol', 'dot(w, x)'],
      ['b', 'the bias, added once at the end', 'b'],
    ],
    code: 'let z = b\nfor (let i = 0; i < x.length; i++) {\n  z += w[i] * x[i]\n}',
    example: ['w = [2, −1], x = [1, 3], b = 0.5', '2 × 1 = 2,  −1 × 3 = −3', 'z = 2 + (−3) + 0.5 = −0.5'],
  },
  act: {
    words: 'The neuron\'s output a is the sum z passed through a function f, the activation function. With relu, negative sums become 0 and positive sums stay the same.',
    symbols: [
      ['a', 'the output of the neuron (its "activation")', 'output'],
      ['f', 'the activation function, e.g. relu', 'activation.forward'],
      ['z', 'the sum from the formula above', 'z'],
    ],
    code: 'const a = Math.max(0, z)   // with relu as f',
    example: ['z = −0.5  →  a = max(0, −0.5) = 0', 'z = 1.2  →  a = max(0, 1.2) = 1.2'],
  },
  plane: {
    words: 'The set of all inputs x for which the neuron\'s sum is exactly 0. With two inputs, those points form a straight line; it splits the inputs into a "positive" side and a "negative" side.',
    symbols: [
      [r`\{\, \dots : \dots \,\}`, '"the set of all … such that …": every input that makes the condition true', 'allPoints.filter(…)'],
      [r`\mathbf{w}\cdot\mathbf{x} + b = 0`, 'the condition: the neuron\'s sum is exactly 0', 'z === 0'],
    ],
    code: '// all points where the sum is exactly zero (a line, for 2 inputs)\nconst onTheLine = points.filter(x => dot(w, x) + b === 0)',
    example: ['w = [1, 1], b = −1: the sum is x₁ + x₂ − 1', 'it is 0 for (1, 0), (0, 1), (0.5, 0.5): the line x₁ + x₂ = 1', '(2, 2) gives +3: positive side;  (0, 0) gives −1: negative side'],
  },
  distance: {
    words: 'How far an input is from the neuron\'s line: the sum z divided by the length of the weight vector. Positive on one side, negative on the other. So z itself measures distance from the line, scaled by the size of the weights.',
    symbols: [
      [r`\mathbf{w}\cdot\mathbf{x} + b`, 'the neuron\'s sum z', 'z'],
      [r`\lVert \mathbf{w} \rVert`, 'the length of the weight vector: √(w₁² + w₂² + …)', 'Math.hypot(...w)'],
    ],
    code: 'const distance = (dot(w, x) + b) / Math.hypot(...w)',
    example: ['w = [3, 4], b = 0, x = [1, 1]', 'sum = 3 + 4 = 7,  length of w = √(9 + 16) = 5', 'distance = 7 / 5 = 1.4'],
  },
  binary: {
    words: 'When every input is 0 or 1, the sum is simply the bias plus the weights of the inputs that are 1. Inputs that are 0 drop out completely.',
    symbols: [
      [r`\sum_{i \,:\, x_i = 1}`, 'add up, but only for the inputs i that are 1', 'for (…) if (x[i] === 1)'],
      ['w_i', 'the weight of that input', 'w[i]'],
    ],
    code: 'let z = b\nfor (let i = 0; i < x.length; i++) {\n  if (x[i] === 1) z += w[i]\n}',
    example: ['sensors x = [1, 0, 1], w = [0.5, 9, −0.2], b = 0.1', 'only sensors 1 and 3 are on', 'z = 0.1 + 0.5 + (−0.2) = 0.4  (the 9 is ignored)'],
  },
}

export const ACTIVATIONS: Record<string, FormulaDecoder> = {
  collapse: {
    words: 'Two layers without an activation in between: the first layer\'s output goes straight into the second. Multiply it out and you get one matrix times x plus one bias, exactly the shape of a single layer. So the second layer added nothing.',
    symbols: [
      [r`W_1, W_2`, 'the weight tables of layer 1 and layer 2', 'W1, W2'],
      [r`\mathbf{b}_1, \mathbf{b}_2`, 'their bias lists', 'b1, b2'],
      [r`W_2 W_1`, 'two matrices multiplied: again just one table', "W' (one table)"],
      [r`\underbrace{\dots}_{W'}`, 'a brace underneath gives a name to the part above it', ''],
    ],
    example: ['with plain numbers: layer 1 is 2x + 1, layer 2 is 3y + 4', '3(2x + 1) + 4 = 6x + 7', 'that is one layer again: "multiply by 6, add 7"'],
  },
  relu: {
    words: 'relu keeps positive numbers and turns negative numbers into 0. Its slope (derivative) is 1 where it is active and 0 where it is off.',
    symbols: [
      [r`\max(0, z)`, 'the bigger of 0 and z', 'Math.max(0, z)'],
      [r`\operatorname{relu}'(z)`, 'the slope of relu at z (the little dash means "derivative")', 'z > 0 ? 1 : 0'],
      [r`\begin{cases} \dots \end{cases}`, 'a curly bracket: if … else …', '? :'],
    ],
    code: 'const relu = (z) => Math.max(0, z)\nconst reluSlope = (z) => (z > 0 ? 1 : 0)',
    example: ['relu(3) = 3,  slope 1', 'relu(−2) = 0,  slope 0'],
  },
  sigmoid: {
    words: 'Sigmoid squashes any number into a value between 0 and 1: big negative → almost 0, zero → 0.5, big positive → almost 1. Its slope can be calculated from its own output: output × (1 − output), and that is never more than ¼.',
    symbols: [
      [r`\sigma(z)`, 'sigma of z: the sigmoid function', 'sigmoid(z)'],
      [r`e^{-z}`, 'e (≈ 2.718) to the power −z', 'Math.exp(-z)'],
      [r`\sigma'(z)`, 'the slope of sigmoid at z', ''],
      [r`\le \tfrac14`, 'is at most one quarter', ''],
    ],
    code: 'const sigmoid = (z) => 1 / (1 + Math.exp(-z))\nconst sigmoidSlope = (z) => sigmoid(z) * (1 - sigmoid(z))',
    example: ['z = 0: e⁰ = 1, so σ = 1 / (1 + 1) = 0.5', 'slope = 0.5 × (1 − 0.5) = 0.25 (the steepest it gets)', 'z = 5: σ ≈ 0.993, slope ≈ 0.007 (almost flat)'],
  },
  tanh: {
    words: 'tanh is like sigmoid, but squashes into −1 to 1 instead of 0 to 1, centred on 0. Its slope is 1 − output².',
    symbols: [
      [r`\tanh(z)`, '"tanch" (hyperbolic tangent): a built-in function', 'Math.tanh(z)'],
      [r`2\sigma(2z) - 1`, 'the same curve, built from sigmoid', ''],
      [r`\tanh^2(z)`, 'tanh(z) squared', 'Math.tanh(z) ** 2'],
    ],
    code: 'const tanh = (z) => Math.tanh(z)\nconst tanhSlope = (z) => 1 - Math.tanh(z) ** 2',
    example: ['tanh(0) = 0, slope 1', 'tanh(2) ≈ 0.96, slope ≈ 1 − 0.93 = 0.07'],
  },
  softmax: {
    words: 'Softmax turns a list of numbers into percentages that add up to 100%. Raise e to the power of each number (which makes everything positive), then divide each by the total.',
    symbols: [
      [r`\operatorname{softmax}(\mathbf{z})_i`, 'item i of the softmax of the list z', 'p[i]'],
      [r`e^{z_i}`, 'e to the power of item i', 'Math.exp(z[i])'],
      [r`\sum_j e^{z_j}`, 'the total of e^… over all items j', 'total'],
    ],
    code: 'const exps = z.map(v => Math.exp(v))\nconst total = exps.reduce((s, v) => s + v, 0)\nconst p = exps.map(v => v / total)   // adds up to 1',
    example: ['z = [2, 1, 0]', 'e² ≈ 7.39, e¹ ≈ 2.72, e⁰ = 1, total ≈ 11.11', 'p ≈ [0.67, 0.24, 0.09]  →  67%, 24%, 9%'],
  },
  shift: {
    words: 'Subtracting the same number c from every input doesn\'t change softmax: e^(−c) appears on the top and the bottom of the fraction, so it cancels. The code uses this to subtract the largest value first, so e^… never overflows.',
    symbols: [
      ['c', 'any number; the code uses the largest z', 'largest'],
      [r`e^{z_i - c} = e^{-c}\,e^{z_i}`, 'a power rule: subtracting in the exponent = multiplying by e^(−c)', ''],
    ],
    code: 'const largest = Math.max(...z)\nconst exps = z.map(v => Math.exp(v - largest))   // safe: at most e⁰ = 1',
    example: ['z = [1000, 999]: e¹⁰⁰⁰ is "Infinity" in JavaScript', 'subtract 1000: [0, −1] → e⁰ = 1, e⁻¹ ≈ 0.37', 'p ≈ [0.73, 0.27], the same answer, no overflow'],
  },
  jacobian: {
    words: 'Because all softmax outputs share one total, changing one input changes every output. This table says how much: raising input j changes output i by p_i × (1 − p_j) if i = j, and by −p_i × p_j otherwise.',
    symbols: [
      [r`\frac{\partial p_i}{\partial z_j}`, 'how much output i changes when input j is nudged', 'J[i][j]'],
      [r`\delta_{ij}`, '"Kronecker delta": 1 if i and j are the same, else 0', 'i === j ? 1 : 0'],
    ],
    code: 'const J = p.map((pi, i) => p.map((pj, j) => pi * ((i === j ? 1 : 0) - pj)))',
    example: ['p = [0.7, 0.3]', 'J[0][0] = 0.7 × (1 − 0.7) = 0.21: raising z₁ raises p₁', 'J[0][1] = 0.7 × (0 − 0.3) = −0.21: raising z₂ lowers p₁'],
  },
  softBack: {
    words: 'To send a gradient back through softmax, the code never builds the whole table. Each input\'s gradient is its probability times (its own incoming gradient minus the probability-weighted average of all incoming gradients).',
    symbols: [
      [r`\frac{\partial L}{\partial z_i}`, 'how much the loss changes with softmax input i: what we want', 'dSums[i]'],
      [r`\frac{\partial L}{\partial p_i}`, 'how much the loss changes with output i: given', 'dOutputs[i]'],
      [r`\sum_j p_j \frac{\partial L}{\partial p_j}`, 'the weighted average of the incoming gradients', 'weightedAverage'],
    ],
    code: 'const weightedAverage = p.reduce((s, pj, j) => s + pj * dOutputs[j], 0)\nconst dSums = p.map((pi, i) => pi * (dOutputs[i] - weightedAverage))',
    example: ['p = [0.5, 0.5], dOutputs = [−2, 0]', 'weighted average = 0.5 × (−2) + 0.5 × 0 = −1', 'dSums = [0.5 × (−2 + 1), 0.5 × (0 + 1)] = [−0.5, 0.5]'],
  },
}

export const FORWARD: Record<string, FormulaDecoder> = {
  layer: {
    words: 'A whole layer in one line: multiply the weight table W with the input list x, add the bias list b, then apply the activation to every item.',
    symbols: [
      [r`\mathbf{z}`, 'the list of sums, one per neuron', 'sums'],
      [r`W\mathbf{x}`, 'matrix times vector: for every row of W, a dot product with x', 'W.map(row => dot(row, x))'],
      [r`\mathbf{b}`, 'the list of biases, one per neuron', 'biases'],
      [r`f(\mathbf{z})`, 'the activation applied to every item', 'sums.map(f)'],
    ],
    code: 'const z = W.map((row, n) => dot(row, x) + b[n])\nconst a = z.map(v => Math.max(0, v))   // relu',
  },
  matrix: {
    words: 'The same formula, written out in full. Each row of the big table holds one neuron\'s weights. Row 1 times the input column gives z₁, row 2 gives z₂, and so on. Then each bias is added to its own row.',
    symbols: [
      [r`w_{jk}`, 'the weight in row j (neuron j) and column k (input k)', 'W[j][k]'],
      [r`\begin{pmatrix} \cdots \end{pmatrix}`, 'round brackets around numbers: a list (one column) or a table', 'array'],
    ],
    code: 'for (let j = 0; j < W.length; j++) {          // every neuron (row)\n  z[j] = b[j]\n  for (let k = 0; k < x.length; k++) {      // every input (column)\n    z[j] += W[j][k] * x[k]\n  }\n}',
    example: ['W = [[1, 2], [3, 4]], x = [1, 1], b = [0, 1]', 'z₁ = 1·1 + 2·1 + 0 = 3', 'z₂ = 3·1 + 4·1 + 1 = 8,  so z = [3, 8]'],
  },
  shapes: {
    words: 'The sizes: W has m rows (neurons) and n columns (inputs); x has n numbers; b, z and a have m numbers each. The number of columns of W must equal the length of x.',
    symbols: [
      [r`\mathbb{R}^{m \times n}`, 'a table of real numbers with m rows and n columns', 'number[][] (m × n)'],
      [r`\mathbb{R}^{n}`, 'a list of n real numbers', 'number[] (length n)'],
      [r`\in`, '"is a", "has the type"', ':'],
    ],
    code: 'W.length === m        // rows = neurons\nW[0].length === n     // columns = inputs\nx.length === n\nz.length === m',
    example: ['snake layer 1: 24 neurons, 11 sensors', 'W is 24 × 11, x has 11 numbers', 'z, b and a have 24 numbers'],
  },
  network: {
    words: 'The whole network as a loop over the layers. Start with the input. Every layer takes the previous layer\'s outputs, computes its sums and activations, and passes them on. The last layer\'s outputs are the answer ŷ.',
    symbols: [
      [r`\mathbf{a}^{(l)}`, 'the outputs of layer l (the (l) is a label, not a power)', 'outputs[l]'],
      [r`\mathbf{a}^{(0)} = \mathbf{x}`, 'layer 0 is the input itself', 'outputs[0] = input'],
      [r`W^{(l)}, \mathbf{b}^{(l)}, f^{(l)}`, 'the weights, biases and activation of layer l', 'layers[l - 1]'],
      [r`\hat{\mathbf{y}}`, '"y hat": the network\'s answer (the hat means "predicted")', 'outputs.at(-1)'],
      ['L', 'the number of layers (here it is not the loss)', 'layers.length'],
    ],
    code: 'let a = x\nfor (const layer of layers) {\n  const z = layer.W.map((row, n) => dot(row, a) + layer.b[n])\n  a = z.map(layer.f)\n}\nconst prediction = a',
  },
  composed: {
    words: 'The snake network as one nested function: the input goes through layer 1 and relu, then through layer 2 and relu, then through layer 3, which has no activation. Read it from the inside out.',
    symbols: [
      [r`\operatorname{relu}(\dots)`, 'relu applied to every item of the list inside', 'list.map(relu)'],
      [r`W^{(1)}, W^{(2)}, W^{(3)}`, 'the three weight tables', 'layers[0..2].weights'],
    ],
    code: 'const h1 = relu(add(matVec(W1, x), b1))     // innermost first\nconst h2 = relu(add(matVec(W2, h1), b2))\nconst q  = add(matVec(W3, h2), b3)          // 3 Q-values',
  },
  he: {
    words: 'The starting weights are random numbers between −√(2/n) and +√(2/n), where n is the number of inputs of the layer. More inputs means smaller weights, so the sums don\'t blow up.',
    symbols: [
      [r`w \sim \mathcal{U}(a, b)`, '"w is drawn uniformly from a to b": any value in between is equally likely', 'a + Math.random() * (b - a)'],
      [r`\sqrt{2/n}`, 'the square root of 2 divided by the number of inputs', 'Math.sqrt(2 / n)'],
      [r`\operatorname{Var}(w)`, 'the variance: how spread out the random weights are', ''],
    ],
    code: 'const scale = Math.sqrt(2 / inputCount)\nconst w = (Math.random() * 2 - 1) * scale   // between −scale and +scale',
    example: ['layer 1 has n = 11 inputs: √(2/11) ≈ 0.43', 'so its weights start between −0.43 and +0.43', 'layer 2 (n = 24): between −0.29 and +0.29'],
  },
  batch: {
    words: 'Frameworks process B examples at once: put the examples as rows of a table X, multiply by the transposed weight table, and add the bias to every row. Same maths as one example at a time, just faster.',
    symbols: [
      ['X', 'a table with one example per row (B rows)', 'batch'],
      [r`W^{\top}`, '"W transposed": W with rows and columns swapped', 'transpose(W)'],
      [r`\mathbf{1}\mathbf{b}^{\top}`, 'the bias, copied onto every row', ''],
    ],
    code: '// one example at a time (this project):\nconst Z = X.map(x => W.map((row, n) => dot(row, x) + b[n]))',
  },
}

export const LOSS: Record<string, FormulaDecoder> = {
  mse: {
    words: 'For every output, take the difference with the target, square it, and add those up. Then halve it. 0 means perfect; bigger means more wrong.',
    symbols: [
      [r`\hat{y}_i`, 'output i of the network ("y hat": the prediction)', 'outputs[i]'],
      ['t_i', 'target i: the right answer', 'targets[i]'],
      [r`(\dots)^2`, 'squared: multiplied by itself', '** 2'],
      [r`\tfrac12`, 'one half (only there to make the derivative neat)', '0.5 *'],
    ],
    code: 'let L = 0\nfor (let i = 0; i < y.length; i++) {\n  L += 0.5 * (y[i] - t[i]) ** 2\n}',
    example: ['y = [3, 1], t = [5, 1]', '½ × (3 − 5)² = ½ × 4 = 2,  ½ × (1 − 1)² = 0', 'L = 2'],
  },
  mseGrad: {
    words: 'The slope of the squared error for each output is simply "output minus target". Positive means the output is too high; negative means too low.',
    symbols: [
      [r`\frac{\partial L}{\partial \hat{y}_i}`, 'how much the loss changes if output i is nudged up', 'dOutputs[i]'],
    ],
    code: 'const dOutputs = y.map((yi, i) => yi - t[i])',
    example: ['y = 3, t = 5  →  3 − 5 = −2: "raise the output"', 'y = 6, t = 5  →  +1: "lower the output"'],
  },
  batch: {
    words: 'The loss of a batch is the average of the losses of its B examples.',
    symbols: [
      [r`\mathcal{L}`, 'curly L: the loss of the whole batch', 'averageLoss'],
      ['B', 'the number of examples in the batch', 'examples.length'],
      [r`\mathbf{t}^{(k)}`, 'the target of example k (a label, not a power)', 'examples[k].target'],
    ],
    code: 'let total = 0\nfor (const { input, target } of examples) total += loss(predict(input), target)\nconst averageLoss = total / examples.length',
  },
  cce: {
    words: 'For a classifier: look only at the probability the network gave to the correct class, and take minus its logarithm. Sure and right (p = 1) gives 0; the less probability it gave the right class, the bigger the loss.',
    symbols: [
      [r`p_c`, 'the predicted probability of the correct class c', 'probabilities[correctClass]'],
      [r`\ln`, 'the natural logarithm', 'Math.log'],
    ],
    code: 'const L = -Math.log(probabilities[correctClass])',
    example: ['p_c = 1    →  −ln(1) = 0', 'p_c = 0.5  →  −ln(0.5) ≈ 0.69', 'p_c = 0.1  →  −ln(0.1) ≈ 2.30'],
  },
  onehot: {
    words: 'The same loss written for any target: y is a list of 0s with a single 1 at the correct class (a "one-hot" vector). Multiplying by it keeps only the correct class\'s term.',
    symbols: [
      [r`y_i`, 'item i of the one-hot target: 1 for the correct class, else 0', 'i === correctClass ? 1 : 0'],
      [r`\underbrace{1}_{c}`, 'the 1 sits at position c', ''],
    ],
    code: 'let L = 0\nfor (let i = 0; i < p.length; i++) {\n  L -= y[i] * Math.log(p[i])   // only the correct class adds anything\n}',
  },
  derive1: {
    words: 'Working out the gradient of softmax followed by cross-entropy, one step at a time. Only the correct class\'s probability is in the loss, so only its slope (−1/p_c) matters. Multiplied by softmax\'s table of slopes, everything cancels down to "p_i minus 1 for the correct class, p_i for the others".',
    symbols: [
      [r`\frac{\partial L}{\partial z_i}`, 'how the loss changes with softmax input i', 'dSums[i]'],
      [r`-\frac{1}{p_c}`, 'the slope of −ln(p_c)', '-1 / p[c]'],
      [r`p_c(\delta_{ci} - p_i)`, 'softmax\'s slope (from the Jacobian in lesson 2)', ''],
      [r`\delta_{ci}`, '1 if i is the correct class, else 0', 'i === c ? 1 : 0'],
    ],
    example: ['p = [0.7, 0.2, 0.1], correct class 0', 'class 0: 0.7 − 1 = −0.3 ("make it more likely")', 'class 1: 0.2, class 2: 0.1 ("make them less likely")'],
  },
  derive2: {
    words: 'The result of all that: the gradient is "the predicted probabilities minus the one-hot truth".',
    symbols: [
      [r`\mathbf{p}`, 'the predicted probabilities', 'p'],
      [r`\mathbf{y}`, 'the one-hot target', 'y'],
    ],
    code: 'const dSums = p.map((pi, i) => pi - (i === correctClass ? 1 : 0))',
  },
}
