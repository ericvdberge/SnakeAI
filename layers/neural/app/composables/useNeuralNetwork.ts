import type { ActivationName } from './useActivationFunction'
import { useDenseLayer, type DenseLayer } from './useDenseLayer'
import { useRandom } from './useRandom'
import { useSGDOptimizer } from './useSGDOptimizer'

/**
 * A neural network: dense layers in a row, where the outputs of one layer are the inputs of the next.
 *
 * Build one by listing its layers:
 *
 *   const network = useNeuralNetwork(2)       // 2 numbers go in
 *     .dense(16, 'relu')                      // hidden layer: 16 neurons
 *     .dense(3, 'softmax')                    // output layer: 3 numbers come out
 *     .build({ learningRate: 0.1 })
 *
 *   network.predict([0.5, -0.2])              // → [0.31, 0.36, 0.33]  (a random guess at first)
 *   network.train(examples, useCategoricalCrossEntropy())   // learn a little from some examples
 *
 * The pieces it's made of, each in its own small file:
 *   useDenseLayer           one layer: forward + backward
 *   useActivationFunction   relu, sigmoid, tanh, linear, softmax
 *   useMeanSquaredError / useCategoricalCrossEntropy   how wrong is an answer (the loss)
 *   useSGDOptimizer         nudges the weights to make the loss smaller
 */

/** A loss function: how wrong is an output, and in which direction should each output move? */
export interface Loss<Target> {
  forward: (outputs: number[], target: Target) => number
  backward: (outputs: number[], target: Target) => number[]
}

/** One training example: for this input, the right answer is this target. */
export interface Example<Target = number[]> {
  input: number[]
  target: Target
}

/** Builder: start with the number of inputs, add layers with .dense(), finish with .build(). */
export function useNeuralNetwork(inputCount: number) {
  const plan: { size: number, activation: ActivationName }[] = []

  const builder = {
    dense(size: number, activation: ActivationName = 'relu') {
      plan.push({ size, activation })
      return builder
    },
    build(options: { learningRate?: number, seed?: number } = {}) {
      return createNetwork(inputCount, plan, options.learningRate ?? 0.01, useRandom(options.seed))
    },
  }
  return builder
}

function createNetwork(inputCount: number, plan: { size: number, activation: ActivationName }[], learningRate: number, random: () => number) {
  // Each layer's inputs are the previous layer's neurons (or the network's inputs for the first).
  const layers: DenseLayer[] = plan.map(({ size, activation }, i) =>
    useDenseLayer(i === 0 ? inputCount : plan[i - 1]!.size, size, activation, random))
  const optimizer = useSGDOptimizer(learningRate)

  /** Run the input through every layer. Returns every layer's outputs, starting with the input itself. */
  function forward(input: number[]): number[][] {
    const outputs = [input]
    for (const layer of layers) outputs.push(layer.forward(outputs.at(-1)!))
    return outputs
  }

  /** The network's answer for one input (the last layer's outputs). */
  function predict(input: number[]): number[] {
    return forward(input).at(-1)!
  }

  /** Backpropagation: send dLoss/dOutput back through the layers, last layer first. */
  function backward(dOutputs: number[]) {
    let d = dOutputs
    for (let i = layers.length - 1; i >= 0; i--) d = layers[i]!.backward(d)
  }

  /**
   * One learning step on a batch of examples. Returns the average loss (before the step).
   *   1. for every example: predict, measure the loss, and backpropagate its gradient
   *   2. then let the optimizer move every weight a little against the averaged gradient
   */
  function train<Target>(examples: Example<Target>[], loss: Loss<Target>): number {
    let totalLoss = 0
    for (const { input, target } of examples) {
      const outputs = predict(input)
      totalLoss += loss.forward(outputs, target)
      backward(loss.backward(outputs, target))
    }
    for (const layer of layers) optimizer.update(layer, examples.length)
    return totalLoss / examples.length
  }

  /** Copy another network's weights into this one (it must have the same layers). */
  function copyFrom(other: Network) {
    other.layers.forEach((layer, i) => {
      layers[i]!.weights = layer.weights.map(row => [...row])
      layers[i]!.biases = [...layer.biases]
    })
  }

  /** A separate network with the same layers and a copy of the weights. */
  function clone(): Network {
    const copy = createNetwork(inputCount, plan, learningRate, random)
    copy.copyFrom(network)
    return copy
  }

  const network = {
    layers,
    learningRate,
    /** Neurons per layer, inputs first: e.g. [11, 24, 16, 3]. */
    sizes: [inputCount, ...plan.map(layer => layer.size)],
    forward,
    predict,
    backward,
    train,
    copyFrom,
    clone,
  }
  return network
}

export type Network = ReturnType<typeof createNetwork>
