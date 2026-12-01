import { describe, expect, it } from 'vitest'
import { useNeuralNetwork, useRandom, type Activation, type Network } from '../layers/neural/app/composables/useNeuralNetwork'

const mse = (net: Network, x: number[][], t: number[][]) =>
  net.forward(x).reduce((sum, row, s) => sum + row.reduce((a, y, o) => a + 0.5 * (y - t[s]![o]!) ** 2, 0), 0)

describe('useNeuralNetwork', () => {
  it('builds the layer sizes from the chain', () => {
    const net = useNeuralNetwork(11).dense(24).dense(16).dense(3, 'linear').build()
    expect(net.sizes).toEqual([11, 24, 16, 3])
    expect(net.layers[1]!.weights).toHaveLength(16)
    expect(net.layers[1]!.weights[0]).toHaveLength(24)
  })

  it('computes a known forward pass', () => {
    const net = useNeuralNetwork(2).dense(2, 'relu').build()
    net.layers[0]!.weights = [[2, -3], [-1, -1]]
    net.layers[0]!.biases = [0.5, 0]
    expect(net.forward([[1, 2]])).toEqual([[0, 0]])
    expect(net.forward([[3, 1]])).toEqual([[3.5, 0]])
  })

  // Gradients from backward() must match finite differences of the loss.
  it.each<Activation>(['tanh', 'sigmoid', 'relu'])('passes a numerical gradient check (%s)', (activation) => {
    const random = useRandom(7)
    const net = useNeuralNetwork(3).dense(5, activation).dense(4, 'tanh').dense(2, 'linear').build({ seed: 7 })
    const x = Array.from({ length: 4 }, () => [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1])
    const t = Array.from({ length: 4 }, () => [random() * 2 - 1, random() * 2 - 1])
    net.backward(net.forward(x).map((row, s) => row.map((y, o) => y - t[s]![o]!)))

    const eps = 1e-6
    for (const layer of net.layers) {
      layer.weights.forEach((w, o) => w.forEach((value, i) => {
        w[i] = value + eps
        const plus = mse(net, x, t)
        w[i] = value - eps
        const minus = mse(net, x, t)
        w[i] = value
        const numeric = (plus - minus) / (2 * eps)
        expect(Math.abs(numeric - layer.gradWeights[o]![i]!)).toBeLessThan(1e-5 + 1e-4 * Math.abs(numeric))
      }))
    }
  })

  it('learns XOR', () => {
    const net = useNeuralNetwork(2).dense(8, 'tanh').dense(1, 'sigmoid').build({ learningRate: 0.05, seed: 3 })
    const x = [[0, 0], [0, 1], [1, 0], [1, 1]]
    const t = [0, 1, 1, 0]
    for (let epoch = 0; epoch < 2000; epoch++) net.train(x, out => out.map((y, s) => [y[0]! - t[s]!]))
    net.forward(x).forEach((y, s) => expect(Math.abs(y[0]! - t[s]!)).toBeLessThan(0.1))
  })

  it('clones weights into an independent copy', () => {
    const net = useNeuralNetwork(3).dense(4).dense(2, 'linear').build({ seed: 1 })
    const copy = net.clone()
    expect(copy.forward([[0.1, -0.4, 0.9]])).toEqual(net.forward([[0.1, -0.4, 0.9]]))
    copy.layers[0]!.weights[0]![0] = 99
    expect(net.layers[0]!.weights[0]![0]).not.toBe(99)
  })
})
