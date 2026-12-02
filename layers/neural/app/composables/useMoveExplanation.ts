import { useActivationFunction } from './useActivationFunction'
import { useMeanSquaredError } from './useMeanSquaredError'
import { useNeuralNetwork } from './useNeuralNetwork'

/**
 * Explains one recorded move with real numbers, for the guided tour on /learn:
 * what the network saw, what each layer computed, which move it chose, what the move was
 * really worth, and which weights one learning step on this move would change.
 *
 * Everything is recomputed with the network's weights from the end of the game, so all the numbers
 * fit together. (While playing, the weights were still shifting a little.)
 *
 * The learning part uses the simple form of the Q-learning target:
 *   real value = reward + gamma × best Q-value of the next state
 * (the real agent scores the next state with its target network; the idea is the same).
 */

/** The parts of a recorded run this needs. */
export interface ExplainableRun {
  sizes: number[]
  observationLabels: string[]
  actionLabels: string[]
  /** [layer][neuron][input] */
  weights: number[][][]
  biases: number[][]
  steps: { activations: number[][], action: number, explored: boolean, reward: number }[]
}

/** One term of a neuron's sum: input × weight. */
export interface Term {
  label: string
  input: number
  weight: number
  product: number
}

/** How one neuron of a hidden layer computed its output. */
export interface NeuronMath {
  /** Layer number counted from the input layer (1 = first hidden layer). */
  layer: number
  neuron: number
  bias: number
  /** The biggest contributions, largest first. */
  terms: Term[]
  /** The sum of all the other, smaller contributions. */
  rest: number
  restCount: number
  sum: number
  output: number
}

/** What backpropagation computed in one layer (layer 0 = the first hidden layer). */
export interface BackwardStep {
  layer: number
  /** ∂L/∂a: how the loss changes with each output of this layer. */
  dOutputs: number[]
  /** δ = ∂L/∂z: the same, but for each neuron's sum (through the activation's slope). */
  dSums: number[]
  /** ∂L/∂W = δ · inputsᵀ, one row per neuron. */
  weightGradients: number[][]
  /** ∂L/∂b = δ */
  biasGradients: number[]
  /** ∂L/∂(inputs) = Wᵀ δ, handed to the previous layer as its dOutputs. */
  dInputs: number[]
}

/** A weight that one learning step on this move would change. */
export interface WeightChange {
  /** Which weight matrix (0 = between the inputs and the first hidden layer). */
  layer: number
  neuron: number
  input: number
  before: number
  after: number
}

export function useMoveExplanation(run: ExplainableRun, index: number, options: { learningRate?: number, gamma?: number } = {}) {
  const learningRate = options.learningRate ?? 0.03
  const gamma = options.gamma ?? 0.9
  const step = run.steps[index]!
  const lastLayer = run.sizes.length - 1

  // Rebuild the network with the weights from the end of the game (hidden layers relu, output linear).
  const builder = useNeuralNetwork(run.sizes[0]!)
  run.sizes.slice(1, -1).forEach(size => builder.dense(size, 'relu'))
  const network = builder.dense(run.sizes[lastLayer]!, 'linear').build({ learningRate })
  network.layers.forEach((layer, l) => {
    layer.weights = run.weights[l]!.map(row => [...row])
    layer.biases = [...run.biases[l]!]
  })

  // ---- Forward: what it saw and what every layer computed ----
  const state = step.activations[0]!
  const activations = network.forward(state)
  const qValues = activations[lastLayer]!

  const sensors = run.observationLabels.map((label, i) => ({ label, on: state[i]! > 0.5 }))

  /** The most active neuron of each hidden layer, worked out term by term. */
  const neurons: NeuronMath[] = network.layers.slice(0, -1).map((layer, l) => {
    const inputs = activations[l]!
    const outputs = activations[l + 1]!
    const neuron = outputs.indexOf(Math.max(...outputs))
    const all = inputs.map((input, i) => ({
      label: l === 0 ? run.observationLabels[i]! : `neuron ${i + 1}`,
      input,
      weight: layer.weights[neuron]![i]!,
      product: input * layer.weights[neuron]![i]!,
    })).filter(t => t.input !== 0)
    all.sort((a, b) => Math.abs(b.product) - Math.abs(a.product))
    const terms = all.slice(0, 4)
    const rest = all.slice(4).reduce((total, t) => total + t.product, 0)
    const bias = layer.biases[neuron]!
    const sum = all.reduce((total, t) => total + t.product, bias)
    return { layer: l + 1, neuron, bias, terms, rest, restCount: all.length - terms.length, sum, output: outputs[neuron]! }
  })

  // ---- The move and its reward ----
  const bestNow = qValues.indexOf(Math.max(...qValues))
  const done = index === run.steps.length - 1 // the last recorded move ended the game

  // ---- What should it have said? ----
  const nextState = done ? null : run.steps[index + 1]!.activations[0]!
  const nextBest = nextState ? Math.max(...network.predict(nextState)) : null
  const realValue = step.reward + (nextBest === null ? 0 : gamma * nextBest)
  const guess = qValues[step.action]!
  // The agent moves at most 1 point towards the real value per learning step.
  const correction = Math.max(-1, Math.min(1, realValue - guess))

  // ---- Backpropagation and one gradient-descent step, for this move alone ----
  const target = [...qValues]
  target[step.action] = guess + correction
  const mse = useMeanSquaredError()
  const loss = mse.forward(qValues, target)
  network.forward(state)

  // Walk backwards through the layers ourselves (like network.backward), keeping every step to show it.
  const backward: BackwardStep[] = []
  let dOutputs = mse.backward(qValues, target)
  for (let l = network.layers.length - 1; l >= 0; l--) {
    const layer = network.layers[l]!
    const dSums = useActivationFunction(layer.activation).backward(layer.outputs, dOutputs)
    const dInputs = layer.backward(dOutputs)
    backward.unshift({
      layer: l,
      dOutputs,
      dSums,
      weightGradients: layer.weightGradients.map(row => [...row]),
      biasGradients: [...layer.biasGradients],
      dInputs,
    })
    dOutputs = dInputs
  }

  const changes: WeightChange[] = []
  const weightsAfter = network.layers.map((layer, l) => layer.weights.map((row, n) => row.map((w, i) => {
    const after = w - learningRate * layer.weightGradients[n]![i]!
    if (after !== w) changes.push({ layer: l, neuron: n, input: i, before: w, after })
    return after
  })))
  changes.sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before))

  return {
    index,
    sensors,
    activations,
    neurons,
    qValues,
    action: step.action,
    actionLabel: run.actionLabels[step.action]!,
    explored: step.explored,
    /** The move this network would pick now (it may have changed its mind since the move was made). */
    bestNow,
    reward: step.reward,
    done,
    gamma,
    learningRate,
    nextBest,
    realValue,
    guess,
    error: realValue - guess,
    correction,
    /** The target vector: the current Q-values with only the taken move corrected. */
    target,
    /** Squared-error loss of this move: ½ (guess − corrected guess)². */
    loss,
    /** Backpropagation, layer by layer (index 0 = first hidden layer). */
    backward,
    /** The weights that change the most, largest first. */
    topChanges: changes.slice(0, 8),
    changedCount: changes.length,
    weightsAfter,
  }
}

export type MoveExplanation = ReturnType<typeof useMoveExplanation>
