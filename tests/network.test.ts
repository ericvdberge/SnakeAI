import { describe, expect, it } from 'vitest'
import { useNeuralNetwork, useRandom, type Activation, type Example, type Network } from '../layers/neural/app/composables/useNeuralNetwork'

/** Mean squared error, the same loss train() minimises. */
const loss = (net: Network, examples: Example[]) =>
  examples.reduce((sum, { input, target }) => sum + net.predict(input).reduce((s, y, n) => s + 0.5 * (y - target[n]!) ** 2, 0), 0) / examples.length

describe('useNeuralNetwork', () => {
  it('builds the layer sizes from the chain', () => {
    const net = useNeuralNetwork(11).dense(24).dense(16).dense(3, 'linear').build()
    expect(net.sizes).toEqual([11, 24, 16, 3])
    expect(net.layers[1]!.weights).toHaveLength(16)
    expect(net.layers[1]!.weights[0]).toHaveLength(24)
  })

  it('computes a neuron as activation(bias + Σ weight × input)', () => {
    const net = useNeuralNetwork(2).dense(2, 'relu').build()
    net.layers[0]!.weights = [[2, -3], [-1, -1]]
    net.layers[0]!.biases = [0.5, 0]
    expect(net.predict([3, 1])).toEqual([3.5, 0])
    expect(net.forward([3, 1])).toEqual([[3, 1], [3.5, 0]])
  })

  // Backpropagation must agree with "nudge the weight and measure how the loss changes".
  it.each<Activation>(['tanh', 'sigmoid', 'relu'])('backprop matches numerical gradients (%s)', (activation) => {
    const random = useRandom(7)
    const net = useNeuralNetwork(3).dense(5, activation).dense(4, 'tanh').dense(2, 'linear').build({ seed: 7 })
    const examples = Array.from({ length: 4 }, () => ({
      input: [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1],
      target: [random() * 2 - 1, random() * 2 - 1],
    }))
    const gradients = net.computeGradients(examples)

    const eps = 1e-6
    net.layers.forEach((layer, l) => layer.weights.forEach((weights, n) => weights.forEach((w, i) => {
      weights[i] = w + eps
      const plus = loss(net, examples)
      weights[i] = w - eps
      const minus = loss(net, examples)
      weights[i] = w
      const numeric = (plus - minus) / (2 * eps)
      expect(Math.abs(numeric - gradients.weights[l]![n]![i]!)).toBeLessThan(1e-6 + 1e-4 * Math.abs(numeric))
    })))
  })

  it('learns XOR with plain gradient descent', () => {
    const net = useNeuralNetwork(2).dense(8, 'tanh').dense(1, 'sigmoid').build({ learningRate: 0.5, seed: 3 })
    const examples = [
      { input: [0, 0], target: [0] },
      { input: [0, 1], target: [1] },
      { input: [1, 0], target: [1] },
      { input: [1, 1], target: [0] },
    ]
    const first = net.train(examples)
    for (let epoch = 0; epoch < 5000; epoch++) net.train(examples)
    expect(loss(net, examples)).toBeLessThan(first / 10)
    examples.forEach(({ input, target }) => expect(Math.abs(net.predict(input)[0]! - target[0]!)).toBeLessThan(0.2))
  })

  it('clones weights into an independent copy', () => {
    const net = useNeuralNetwork(3).dense(4).dense(2, 'linear').build({ seed: 1 })
    const copy = net.clone()
    expect(copy.predict([0.1, -0.4, 0.9])).toEqual(net.predict([0.1, -0.4, 0.9]))
    copy.layers[0]!.weights[0]![0] = 99
    expect(net.layers[0]!.weights[0]![0]).not.toBe(99)
  })
})
