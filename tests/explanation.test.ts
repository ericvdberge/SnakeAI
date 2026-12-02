import { describe, expect, it } from 'vitest'
import { useMoveExplanation, type ExplainableRun } from '../layers/neural/app/composables/useMoveExplanation'
import { useNeuralNetwork } from '../layers/neural/app/composables/useNeuralNetwork'

/** A tiny run: 2 sensors, one hidden layer of 3, 2 moves. */
function tinyRun(): ExplainableRun {
  const net = useNeuralNetwork(2).dense(3, 'relu').dense(2, 'linear').build({ seed: 5 })
  const weights = net.layers.map(l => l.weights.map(r => [...r]))
  const biases = net.layers.map(l => [...l.biases])
  return {
    sizes: [2, 3, 2],
    observationLabels: ['Left', 'Right'],
    actionLabels: ['A', 'B'],
    weights,
    biases,
    steps: [
      { activations: net.forward([1, 0]), action: 1, explored: false, reward: 0.1 },
      { activations: net.forward([0, 1]), action: 0, explored: true, reward: -10 },
    ],
  }
}

describe('useMoveExplanation', () => {
  it('recomputes the forward pass and explains a neuron term by term', () => {
    const e = useMoveExplanation(tinyRun(), 0)
    expect(e.sensors).toEqual([{ label: 'Left', on: true }, { label: 'Right', on: false }])
    const n = e.neurons[0]!
    // bias + Σ terms (+ the rest) is the sum, and relu(sum) is the output
    const sum = n.terms.reduce((s, t) => s + t.product, n.bias) + n.rest
    expect(sum).toBeCloseTo(n.sum, 12)
    expect(n.output).toBeCloseTo(Math.max(0, n.sum), 12)
    expect(n.output).toBeCloseTo(e.activations[1]![n.neuron]!, 12)
  })

  it('computes the real value from the reward and the next state', () => {
    const run = tinyRun()
    const e = useMoveExplanation(run, 0, { gamma: 0.9 })
    expect(e.done).toBe(false)
    expect(e.realValue).toBeCloseTo(0.1 + 0.9 * e.nextBest!, 12)
    expect(e.error).toBeCloseTo(e.realValue - e.qValues[1]!, 12)

    const last = useMoveExplanation(run, 1)
    expect(last.done).toBe(true)
    expect(last.realValue).toBe(-10) // the game ended: nothing comes after
    expect(last.correction).toBe(-1) // at most 1 point per step
  })

  it('records backpropagation layer by layer, matching the formulas', () => {
    const e = useMoveExplanation(tinyRun(), 0)
    const [hidden, output] = e.backward
    // output layer is linear: δ = ∂L/∂Q = Q − target, non-zero only for the move that was made
    expect(output!.dSums).toEqual(e.qValues.map((q, i) => q - e.target[i]!))
    expect(output!.dSums.filter(d => d !== 0)).toHaveLength(1)
    // ∂L/∂W = δ · inputsᵀ
    output!.weightGradients.forEach((row, n) => row.forEach((g, i) => expect(g).toBeCloseTo(output!.dSums[n]! * e.activations[1]![i]!, 12)))
    // the hidden layer receives Wᵀ δ, and relu lets it through only where the neuron was active
    expect(hidden!.dOutputs).toEqual(output!.dInputs)
    hidden!.dSums.forEach((d, n) => expect(d).toBe(e.activations[1]![n]! > 0 ? hidden!.dOutputs[n]! : 0))
  })

  it('one learning step moves the guess towards the real value', () => {
    const run = tinyRun()
    const e = useMoveExplanation(run, 1, { learningRate: 0.05 })
    expect(e.changedCount).toBeGreaterThan(0)
    expect(Math.abs(e.topChanges[0]!.after - e.topChanges[0]!.before)).toBeGreaterThanOrEqual(Math.abs(e.topChanges.at(-1)!.after - e.topChanges.at(-1)!.before))

    const after = useMoveExplanation({ ...run, weights: e.weightsAfter }, 1)
    expect(after.qValues[0]!).toBeLessThan(e.qValues[0]!) // the crash move now looks worse
  })
})
