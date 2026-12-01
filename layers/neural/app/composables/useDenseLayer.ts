import { useActivationFunction, type ActivationName } from './useActivationFunction'

/**
 * A dense layer: a row of neurons that all look at the same inputs.
 *
 * Each neuron has
 *  - one weight per input: how much that input counts for this neuron,
 *  - one bias: its starting value before any input is added.
 *
 * A neuron computes:   output = activation(bias + Σ weight × input)
 *
 * The layer works on one example at a time and remembers its last inputs and outputs, because
 * backward() needs them to work out the gradients.
 */
export function useDenseLayer(inputCount: number, neuronCount: number, activationName: ActivationName, random: () => number) {
  const activation = useActivationFunction(activationName)

  // Start with small random weights. Scaling by the number of inputs keeps the sums from getting
  // too big when a neuron has many inputs. Biases start at 0.
  const scale = Math.sqrt(2 / inputCount)
  const zeros = () => Array.from({ length: neuronCount }, () => Array.from({ length: inputCount }, () => 0))

  const layer = {
    inputCount,
    neuronCount,
    activation: activationName,

    /** weights[neuron][input] */
    weights: Array.from({ length: neuronCount }, () => Array.from({ length: inputCount }, () => (random() * 2 - 1) * scale)),
    /** biases[neuron] */
    biases: Array.from({ length: neuronCount }, () => 0),

    /** How each weight should change (added up over a batch, then used and cleared by the optimizer). */
    weightGradients: zeros(),
    biasGradients: Array.from({ length: neuronCount }, () => 0),

    /** The last inputs and outputs, remembered by forward() for backward(). */
    inputs: [] as number[],
    outputs: [] as number[],

    /** Forward pass: inputs → outputs. */
    forward(inputs: number[]): number[] {
      layer.inputs = inputs
      const sums = layer.weights.map((weights, neuron) => {
        let sum = layer.biases[neuron]!
        for (let i = 0; i < inputs.length; i++) sum += weights[i]! * inputs[i]!
        return sum
      })
      layer.outputs = activation.forward(sums)
      return layer.outputs
    },

    /**
     * Backward pass (backpropagation through this layer).
     *
     * Gets:    dOutputs — how much the loss changes when each output changes.
     * Adds up: the gradient of every weight and bias.
     * Returns: dInputs  — how much the loss changes when each input changes, which is exactly
     *          the dOutputs the previous layer needs. That's how the error flows backwards.
     */
    backward(dOutputs: number[]): number[] {
      // 1. Through the activation function: how much does the loss change with each sum?
      const dSums = activation.backward(layer.outputs, dOutputs)

      // 2. The sum was  bias + Σ weight × input, so:
      //    - changing the bias by 1 changes the sum by 1        → bias gradient   = dSum
      //    - changing a weight by 1 changes the sum by its input → weight gradient = dSum × input
      dSums.forEach((dSum, neuron) => {
        layer.biasGradients[neuron]! += dSum
        layer.inputs.forEach((input, i) => (layer.weightGradients[neuron]![i]! += dSum * input))
      })

      // 3. Changing an input changes every neuron's sum by that neuron's weight for it, so
      //    each input gets blamed by all neurons together: dInput = Σ dSum × weight.
      return layer.inputs.map((_, i) => dSums.reduce((total, dSum, neuron) => total + dSum * layer.weights[neuron]![i]!, 0))
    },
  }
  return layer
}

export type DenseLayer = ReturnType<typeof useDenseLayer>
