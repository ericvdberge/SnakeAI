/**
 * Activation functions.
 *
 * A neuron first adds up its weighted inputs into one number, the "sum". The activation function
 * then shapes that sum into the neuron's output. Without it, stacking layers would be pointless:
 * the whole network would just be one big weighted sum and could only learn straight lines.
 *
 * Every activation has two directions:
 *  - forward:  sums → outputs (used to make a prediction)
 *  - backward: "how much does the loss change if an output changes" (dOutputs)
 *              → "how much does the loss change if a sum changes" (dSums)
 *    This is one step of the chain rule, used by backpropagation in useDenseLayer.
 *
 * They work on a whole layer at once (an array with one number per neuron), because softmax needs
 * to see all the neurons of a layer together.
 */

export type ActivationName = 'relu' | 'sigmoid' | 'tanh' | 'linear' | 'softmax'

export interface ActivationFunction {
  forward: (sums: number[]) => number[]
  backward: (outputs: number[], dOutputs: number[]) => number[]
}

/**
 * ReLU: negative sums become 0, positive sums pass through unchanged.
 *   -2 → 0,  0 → 0,  3 → 3
 * The most used activation for hidden layers: simple and fast.
 */
export function useRelu(): ActivationFunction {
  return {
    forward: sums => sums.map(sum => Math.max(0, sum)),
    // The slope of relu is 1 where the neuron was active, and 0 where it output 0.
    backward: (outputs, dOutputs) => dOutputs.map((d, i) => (outputs[i]! > 0 ? d : 0)),
  }
}

/**
 * Sigmoid: squashes any sum into a number between 0 and 1.
 *   -5 → 0.01,  0 → 0.5,  5 → 0.99
 * Handy when an output means "how likely is this?".
 */
export function useSigmoid(): ActivationFunction {
  return {
    forward: sums => sums.map(sum => 1 / (1 + Math.exp(-sum))),
    // The slope of sigmoid can be written with its own output: y × (1 − y).
    backward: (outputs, dOutputs) => dOutputs.map((d, i) => d * outputs[i]! * (1 - outputs[i]!)),
  }
}

/**
 * Tanh: squashes any sum into a number between -1 and 1.
 *   -5 → -1,  0 → 0,  5 → 1
 */
export function useTanh(): ActivationFunction {
  return {
    forward: sums => sums.map(sum => Math.tanh(sum)),
    // The slope of tanh, written with its own output: 1 − y².
    backward: (outputs, dOutputs) => dOutputs.map((d, i) => d * (1 - outputs[i]! ** 2)),
  }
}

/**
 * Linear: no shaping at all, output = sum.
 * Used for outputs that can be any number, like the snake agent's Q-values (e.g. 3.2 or -9.8).
 */
export function useLinear(): ActivationFunction {
  return {
    forward: sums => [...sums],
    // The slope of y = x is 1, so the gradient passes through unchanged.
    backward: (_outputs, dOutputs) => [...dOutputs],
  }
}

/**
 * Softmax: turns a layer of sums into probabilities that add up to 1.
 *   [2, 1, 0.1] → [0.66, 0.24, 0.10]
 * Used as the last layer of a classifier ("which class is this?"), together with
 * useCategoricalCrossEntropy.
 */
export function useSoftmax(): ActivationFunction {
  return {
    forward(sums) {
      // e^sum makes everything positive and makes bigger sums stand out more.
      // Subtracting the largest sum first doesn't change the result, but keeps e^sum from overflowing.
      const largest = Math.max(...sums)
      const exps = sums.map(sum => Math.exp(sum - largest))
      const total = exps.reduce((a, b) => a + b, 0)
      return exps.map(e => e / total)
    },
    backward(outputs, dOutputs) {
      // Every output of softmax depends on every sum (they share the same total), so the slope
      // works out to:  dSum[i] = output[i] × (dOutput[i] − Σ_j output[j] × dOutput[j])
      const weightedAverage = outputs.reduce((total, y, j) => total + y * dOutputs[j]!, 0)
      return outputs.map((y, i) => y * (dOutputs[i]! - weightedAverage))
    },
  }
}

/** Look up an activation function by name, e.g. useActivationFunction('relu'). */
export function useActivationFunction(name: ActivationName): ActivationFunction {
  const activations = { relu: useRelu, sigmoid: useSigmoid, tanh: useTanh, linear: useLinear, softmax: useSoftmax }
  return activations[name]()
}
