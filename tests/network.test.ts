import { describe, expect, it } from 'vitest'
import X from '../layers/neural/data/spiral-X.json'
import y from '../layers/neural/data/spiral-y.json'
import { useAccuracy } from '../layers/neural/app/composables/useAccuracy'
import type { ActivationName } from '../layers/neural/app/composables/useActivationFunction'
import { useCategoricalCrossEntropy } from '../layers/neural/app/composables/useCategoricalCrossEntropy'
import { useMeanSquaredError } from '../layers/neural/app/composables/useMeanSquaredError'
import { useNeuralNetwork, type Example, type Loss, type Network } from '../layers/neural/app/composables/useNeuralNetwork'
import { useRandom } from '../layers/neural/app/composables/useRandom'

const averageLoss = <T>(net: Network, examples: Example<T>[], loss: Loss<T>) =>
  examples.reduce((total, { input, target }) => total + loss.forward(net.predict(input), target), 0) / examples.length

/** Backprop's gradients must match "nudge each weight and measure how the average loss changes". */
function checkGradients<T>(net: Network, examples: Example<T>[], loss: Loss<T>) {
  for (const { input, target } of examples) net.backward(loss.backward(net.predict(input), target))

  for (const layer of net.layers) {
    layer.weights.forEach((weights, neuron) => weights.forEach((w, i) => {
      weights[i] = w + 1e-6
      const plus = averageLoss(net, examples, loss)
      weights[i] = w - 1e-6
      const minus = averageLoss(net, examples, loss)
      weights[i] = w
      const numeric = (plus - minus) / 2e-6
      const analytic = layer.weightGradients[neuron]![i]! / examples.length
      expect(Math.abs(numeric - analytic)).toBeLessThan(1e-6 + 1e-4 * Math.abs(numeric))
    }))
  }
}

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

  it.each<ActivationName>(['relu', 'sigmoid', 'tanh'])('backprop matches numerical gradients with squared error (%s)', (activation) => {
    const random = useRandom(7)
    const net = useNeuralNetwork(3).dense(5, activation).dense(4, 'tanh').dense(2, 'linear').build({ seed: 7 })
    const examples = Array.from({ length: 4 }, () => ({
      input: [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1],
      target: [random() * 2 - 1, random() * 2 - 1],
    }))
    checkGradients(net, examples, useMeanSquaredError())
  })

  it('backprop matches numerical gradients with softmax + cross-entropy', () => {
    const random = useRandom(8)
    const net = useNeuralNetwork(2).dense(6, 'relu').dense(3, 'softmax').build({ seed: 8 })
    const examples = Array.from({ length: 5 }, (_, i) => ({ input: [random() * 2 - 1, random() * 2 - 1], target: i % 3 }))
    checkGradients(net, examples, useCategoricalCrossEntropy())
  })

  it('learns XOR', () => {
    const net = useNeuralNetwork(2).dense(8, 'tanh').dense(1, 'sigmoid').build({ learningRate: 0.5, seed: 3 })
    const examples = [
      { input: [0, 0], target: [0] },
      { input: [0, 1], target: [1] },
      { input: [1, 0], target: [1] },
      { input: [1, 1], target: [0] },
    ]
    for (let epoch = 0; epoch < 5000; epoch++) net.train(examples, useMeanSquaredError())
    examples.forEach(({ input, target }) => expect(Math.abs(net.predict(input)[0]! - target[0]!)).toBeLessThan(0.2))
  })

  it('learns to classify the spiral dataset (softmax + cross-entropy)', { timeout: 30_000 }, () => {
    const examples = (X as number[][]).map((input, i) => ({ input, target: (y as number[])[i]! }))
    const net = useNeuralNetwork(2).dense(32, 'relu').dense(32, 'relu').dense(3, 'softmax').build({ learningRate: 0.5, seed: 1 })
    const loss = useCategoricalCrossEntropy()
    const random = useRandom(1)

    const accuracy = () => useAccuracy(examples.map(e => net.predict(e.input)), examples.map(e => e.target))
    const before = accuracy()
    for (let epoch = 0; epoch < 400; epoch++) {
      // shuffle, then learn in batches of 32
      const shuffled = [...examples].sort(() => random() - 0.5)
      for (let i = 0; i < shuffled.length; i += 32) net.train(shuffled.slice(i, i + 32), loss)
    }
    expect(before).toBeLessThan(0.5) // about 1 in 3: guessing
    expect(accuracy()).toBeGreaterThan(0.75)
  })

  it('clones weights into an independent copy', () => {
    const net = useNeuralNetwork(3).dense(4).dense(2, 'linear').build({ seed: 1 })
    const copy = net.clone()
    expect(copy.predict([0.1, -0.4, 0.9])).toEqual(net.predict([0.1, -0.4, 0.9]))
    copy.layers[0]!.weights[0]![0] = 99
    expect(net.layers[0]!.weights[0]![0]).not.toBe(99)
  })
})
