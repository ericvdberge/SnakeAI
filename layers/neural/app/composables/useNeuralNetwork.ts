/**
 * A tiny neural network written from scratch, created with a builder:
 *
 *   const network = useNeuralNetwork(11)
 *     .dense(24, 'relu')
 *     .dense(16, 'relu')
 *     .dense(3, 'linear')
 *     .build({ learningRate: 0.001 })
 *
 * Batches are arrays of samples (`number[][]`); weights are `[neuron][input]`.
 * Framework-free, so it also runs in the training Web Worker and in tests.
 */

export type Activation = 'relu' | 'tanh' | 'sigmoid' | 'linear'

const ACTIVATIONS: Record<Activation, { f: (z: number) => number, df: (z: number, y: number) => number }> = {
  relu: { f: z => (z > 0 ? z : 0), df: z => (z > 0 ? 1 : 0) },
  tanh: { f: z => Math.tanh(z), df: (_z, y) => 1 - y * y },
  sigmoid: { f: z => 1 / (1 + Math.exp(-z)), df: (_z, y) => y * (1 - y) },
  linear: { f: z => z, df: () => 1 },
}

export interface LayerSpec {
  size: number
  activation: Activation
}

export interface NetworkOptions {
  learningRate?: number
  seed?: number
}

/** Seeded random numbers in [0, 1) (mulberry32), so runs and tests are reproducible. */
export function useRandom(seed = Date.now()) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const matrix = (rows: number, cols: number, value: () => number = () => 0) =>
  Array.from({ length: rows }, () => Array.from({ length: cols }, value))

/** Builder: chain `.dense(size, activation)` calls, then `.build()`. */
export function useNeuralNetwork(inputSize: number) {
  const specs: LayerSpec[] = []
  const builder = {
    dense(size: number, activation: Activation = 'relu') {
      specs.push({ size, activation })
      return builder
    },
    build: (options: NetworkOptions = {}) => createNetwork(inputSize, specs, options),
  }
  return builder
}

function createNetwork(inputSize: number, specs: LayerSpec[], options: NetworkOptions) {
  const learningRate = options.learningRate ?? 0.001
  const random = useRandom(options.seed)
  const gaussian = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())

  const layers = specs.map((spec, index) => {
    const inputs = index === 0 ? inputSize : specs[index - 1]!.size
    const scale = Math.sqrt((spec.activation === 'relu' ? 2 : 1) / inputs) // He / Xavier init
    return {
      ...spec,
      inputs,
      weights: matrix(spec.size, inputs, () => gaussian() * scale),
      biases: new Array<number>(spec.size).fill(0),
      gradWeights: matrix(spec.size, inputs),
      gradBiases: new Array<number>(spec.size).fill(0),
      // Adam moments
      m: { weights: matrix(spec.size, inputs), biases: new Array<number>(spec.size).fill(0) },
      v: { weights: matrix(spec.size, inputs), biases: new Array<number>(spec.size).fill(0) },
      // remembered by forward() for backward()
      input: [] as number[][],
      z: [] as number[][],
      output: [] as number[][],
    }
  })
  let adamStep = 0

  function forward(batch: number[][]): number[][] {
    let x = batch
    for (const layer of layers) {
      const { f } = ACTIVATIONS[layer.activation]
      layer.input = x
      layer.z = x.map(sample => layer.weights.map((w, o) => {
        let sum = layer.biases[o]!
        for (let i = 0; i < w.length; i++) sum += w[i]! * sample[i]!
        return sum
      }))
      layer.output = layer.z.map(row => row.map(f))
      x = layer.output
    }
    return x
  }

  /** Back-propagates dLoss/dOutput (one row per sample of the last forward call) into the gradients. */
  function backward(dOutput: number[][]) {
    let d = dOutput
    for (let l = layers.length - 1; l >= 0; l--) {
      const layer = layers[l]!
      const { df } = ACTIVATIONS[layer.activation]
      const dz = d.map((row, s) => row.map((v, o) => v * df(layer.z[s]![o]!, layer.output[s]![o]!)))
      layer.gradWeights = layer.weights.map((w, o) => w.map((_, i) => dz.reduce((sum, row, s) => sum + row[o]! * layer.input[s]![i]!, 0)))
      layer.gradBiases = layer.biases.map((_, o) => dz.reduce((sum, row) => sum + row[o]!, 0))
      d = layer.input.map((sample, s) => sample.map((_, i) => dz[s]!.reduce((sum, v, o) => sum + v * layer.weights[o]![i]!, 0)))
    }
  }

  /** Adam update (beta1 0.9, beta2 0.999) using the gradients from backward(). */
  function update() {
    adamStep++
    const c1 = 1 - 0.9 ** adamStep
    const c2 = 1 - 0.999 ** adamStep
    const adam = (value: number, grad: number, m: number[], v: number[], k: number) => {
      m[k] = 0.9 * m[k]! + 0.1 * grad
      v[k] = 0.999 * v[k]! + 0.001 * grad * grad
      return value - learningRate * (m[k]! / c1) / (Math.sqrt(v[k]! / c2) + 1e-8)
    }
    for (const layer of layers) {
      layer.weights.forEach((w, o) => w.forEach((value, i) => (w[i] = adam(value, layer.gradWeights[o]![i]!, layer.m.weights[o]!, layer.v.weights[o]!, i))))
      layer.biases.forEach((value, o) => (layer.biases[o] = adam(value, layer.gradBiases[o]!, layer.m.biases, layer.v.biases, o)))
    }
  }

  /** One training step: forward, let `lossGradient` turn outputs into dLoss/dOutput, backward, update. */
  function train(inputs: number[][], lossGradient: (outputs: number[][]) => number[][]) {
    backward(lossGradient(forward(inputs)))
    update()
  }

  /** Single input -> output, plus every layer's activations (input first) for visualisation. */
  function predict(input: number[]) {
    const output = forward([input])[0]!
    return { output, activations: [input, ...layers.map(l => l.output[0]!)] }
  }

  function copyFrom(other: Network) {
    layers.forEach((layer, l) => {
      layer.weights = other.layers[l]!.weights.map(w => [...w])
      layer.biases = [...other.layers[l]!.biases]
    })
  }

  /** A fresh network with the same shape and a copy of the weights. */
  function clone(): Network {
    const copy = createNetwork(inputSize, specs, options)
    copy.copyFrom(network)
    return copy
  }

  const network = {
    layers,
    learningRate,
    /** Neuron count per layer, input layer included. */
    sizes: [inputSize, ...specs.map(s => s.size)],
    forward,
    backward,
    update,
    train,
    predict,
    copyFrom,
    clone,
  }
  return network
}

export type Network = ReturnType<typeof createNetwork>
