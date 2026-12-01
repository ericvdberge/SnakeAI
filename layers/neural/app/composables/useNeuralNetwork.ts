/**
 * A neural network from scratch, written to be read and learned from.
 *
 *   const network = useNeuralNetwork(2)    // 2 numbers go in
 *     .dense(8, 'tanh')                    // a hidden layer of 8 neurons
 *     .dense(1, 'sigmoid')                 // 1 number comes out
 *     .build({ learningRate: 0.5 })
 *
 *   network.predict([0, 1])                                  // -> [0.48]  (random guess at first)
 *   network.train([{ input: [0, 1], target: [1] }, ...])     // nudge every weight a little
 *
 * How it works, in one paragraph:
 * A neuron multiplies each input by a weight, adds them up with a bias, and squashes the result
 * through an activation function. A layer is a row of neurons that all see the same inputs; the
 * outputs of one layer are the inputs of the next. Training compares the network's output with the
 * target, and backpropagation works out, for every weight, "if I increase this weight a tiny bit, how
 * much does the error grow?" (its gradient). Gradient descent then moves every weight a small step
 * the other way, so the error shrinks. Repeat many times and the network learns.
 *
 * No Vue or Nuxt here: this file also runs in the training Web Worker and in the tests.
 */

export type Activation = 'relu' | 'tanh' | 'sigmoid' | 'linear'

/**
 * Activation functions, each with its slope (derivative).
 * The slope is written in terms of the neuron's *output*, which is all backpropagation needs to know.
 */
const ACTIVATIONS: Record<Activation, { apply: (x: number) => number, slope: (output: number) => number }> = {
  // relu: negative values become 0, positive values pass through
  relu: { apply: x => Math.max(0, x), slope: output => (output > 0 ? 1 : 0) },
  // tanh: squashes any number into -1 … 1
  tanh: { apply: x => Math.tanh(x), slope: output => 1 - output * output },
  // sigmoid: squashes any number into 0 … 1
  sigmoid: { apply: x => 1 / (1 + Math.exp(-x)), slope: output => output * (1 - output) },
  // linear: no squashing (used for outputs that can be any number, like Q-values)
  linear: { apply: x => x, slope: () => 1 },
}

export interface Layer {
  activation: Activation
  /** weights[neuron][input]: how strongly each input counts for each neuron. */
  weights: number[][]
  /** biases[neuron]: each neuron's starting value before any input is added. */
  biases: number[]
}

/** One training example: for this input, we want the network to output this target. */
export interface Example {
  input: number[]
  target: number[]
}

/** Same shape as the weights and biases: for each one, which way (and how much) to move it. */
export interface Gradients {
  weights: number[][][]
  biases: number[][]
}

/** Seeded random numbers in [0, 1), so a run can be repeated exactly (handy for tests). */
export function useRandom(seed = Date.now()) {
  let state = seed >>> 0
  return () => {
    // mulberry32: a tiny, good-enough pseudo random number generator
    state = (state + 0x6D2B79F5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Builder: start with the number of inputs, add layers with `.dense()`, finish with `.build()`. */
export function useNeuralNetwork(inputCount: number) {
  const shape: { size: number, activation: Activation }[] = []
  const builder = {
    dense(size: number, activation: Activation = 'relu') {
      shape.push({ size, activation })
      return builder
    },
    build(options: { learningRate?: number, seed?: number } = {}) {
      return createNetwork(inputCount, shape, options.learningRate ?? 0.01, useRandom(options.seed))
    },
  }
  return builder
}

function createNetwork(inputCount: number, shape: { size: number, activation: Activation }[], learningRate: number, random: () => number) {
  // Start with small random weights (scaled by the number of inputs so sums don't explode) and zero biases.
  const layers: Layer[] = shape.map(({ size, activation }, l) => {
    const inputs = l === 0 ? inputCount : shape[l - 1]!.size
    const scale = Math.sqrt(2 / inputs)
    return {
      activation,
      weights: Array.from({ length: size }, () => Array.from({ length: inputs }, () => (random() * 2 - 1) * scale)),
      biases: Array.from({ length: size }, () => 0),
    }
  })

  /** Forward pass for one layer: every neuron computes activation(bias + Σ weight × input). */
  function runLayer(layer: Layer, inputs: number[]): number[] {
    const { apply } = ACTIVATIONS[layer.activation]
    return layer.weights.map((weights, neuron) => {
      let sum = layer.biases[neuron]!
      for (let i = 0; i < inputs.length; i++) sum += weights[i]! * inputs[i]!
      return apply(sum)
    })
  }

  /** Runs the input through every layer. Returns what each layer output, starting with the input itself. */
  function forward(input: number[]): number[][] {
    const outputs = [input]
    for (const layer of layers) outputs.push(runLayer(layer, outputs[outputs.length - 1]!))
    return outputs
  }

  /** The network's answer for one input. */
  function predict(input: number[]): number[] {
    return forward(input).at(-1)!
  }

  /**
   * Backpropagation: how should each weight and bias change to reduce the error on these examples?
   * The error we minimise is the mean squared error: average of ½ (output − target)².
   */
  function computeGradients(examples: Example[]): Gradients {
    const gradients: Gradients = {
      weights: layers.map(l => l.weights.map(w => w.map(() => 0))),
      biases: layers.map(l => l.biases.map(() => 0)),
    }

    for (const { input, target } of examples) {
      // 1. Forward pass, remembering every layer's output.
      const outputs = forward(input)

      // 2. Error at the output: for squared error, d(½(output − target)²)/d(output) = output − target.
      let error = outputs.at(-1)!.map((output, n) => output - target[n]!)

      // 3. Walk backwards through the layers (the chain rule).
      for (let l = layers.length - 1; l >= 0; l--) {
        const layer = layers[l]!
        const layerInputs = outputs[l]!
        const layerOutputs = outputs[l + 1]!
        const { slope } = ACTIVATIONS[layer.activation]

        // How much each neuron's raw sum should change: its error times its activation's slope.
        const delta = error.map((e, n) => e * slope(layerOutputs[n]!))

        // A weight's gradient is delta × the input it multiplies; a bias's gradient is just delta.
        delta.forEach((d, n) => {
          gradients.biases[l]![n]! += d / examples.length
          layerInputs.forEach((x, i) => (gradients.weights[l]![n]![i]! += (d * x) / examples.length))
        })

        // Pass the error back to the previous layer: each input gets blamed through the weights it used.
        error = layerInputs.map((_, i) => delta.reduce((sum, d, n) => sum + d * layer.weights[n]![i]!, 0))
      }
    }
    return gradients
  }

  /**
   * One step of gradient descent: move every weight and bias a little bit against its gradient.
   * Returns the mean squared error on the examples (before the step), so you can watch it go down.
   */
  function train(examples: Example[]): number {
    const loss = examples.reduce((sum, { input, target }) =>
      sum + predict(input).reduce((s, output, n) => s + 0.5 * (output - target[n]!) ** 2, 0), 0) / examples.length

    const gradients = computeGradients(examples)
    layers.forEach((layer, l) => {
      layer.weights.forEach((weights, n) => weights.forEach((w, i) => (weights[i] = w - learningRate * gradients.weights[l]![n]![i]!)))
      layer.biases.forEach((b, n) => (layer.biases[n] = b - learningRate * gradients.biases[l]![n]!))
    })
    return loss
  }

  /** Overwrites this network's weights with a copy of another network's (same shape). */
  function copyFrom(other: Network) {
    other.layers.forEach((layer, l) => {
      layers[l]!.weights = layer.weights.map(w => [...w])
      layers[l]!.biases = [...layer.biases]
    })
  }

  /** A separate network with the same shape and a copy of the weights. */
  function clone(): Network {
    const copy = createNetwork(inputCount, shape, learningRate, random)
    copy.copyFrom(network)
    return copy
  }

  const network = {
    layers,
    learningRate,
    /** Neurons per layer, input layer first: e.g. [11, 24, 16, 3]. */
    sizes: [inputCount, ...shape.map(s => s.size)],
    predict,
    forward,
    computeGradients,
    train,
    copyFrom,
    clone,
  }
  return network
}

export type Network = ReturnType<typeof createNetwork>
