import type { DenseLayer } from './useDenseLayer'

/**
 * Stochastic gradient descent: the step where the network actually learns.
 *
 * Backpropagation filled in a gradient for every weight: "if this weight goes up, the loss goes up
 * by this much". So to make the loss smaller, move every weight a little bit the other way:
 *
 *   weight = weight − learningRate × gradient
 *
 * The learning rate is the step size: too small and learning is slow, too big and it overshoots.
 * "Stochastic" because each step uses a small random batch of examples instead of all of them.
 */
export function useSGDOptimizer(learningRate = 0.01) {
  return {
    learningRate,

    /** Apply the gradients collected over `batchSize` examples, then clear them for the next batch. */
    update(layer: DenseLayer, batchSize: number) {
      layer.weights.forEach((weights, neuron) => {
        weights.forEach((weight, i) => {
          const gradient = layer.weightGradients[neuron]![i]! / batchSize // average over the batch
          weights[i] = weight - learningRate * gradient
          layer.weightGradients[neuron]![i] = 0
        })
      })
      layer.biases.forEach((bias, neuron) => {
        const gradient = layer.biasGradients[neuron]! / batchSize
        layer.biases[neuron] = bias - learningRate * gradient
        layer.biasGradients[neuron] = 0
      })
    },
  }
}
