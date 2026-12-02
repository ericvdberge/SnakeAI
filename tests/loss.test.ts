import { describe, expect, it } from 'vitest'
import { useAccuracy } from '../layers/neural/app/composables/useAccuracy'
import { useSoftmax } from '../layers/neural/app/composables/useActivationFunction'
import { useCategoricalCrossEntropy } from '../layers/neural/app/composables/useCategoricalCrossEntropy'
import { useMeanSquaredError } from '../layers/neural/app/composables/useMeanSquaredError'

describe('useMeanSquaredError', () => {
  const mse = useMeanSquaredError()

  it('is ½ × squared distance, and 0 when right', () => {
    expect(mse.forward([1, 2], [1, 2])).toBe(0)
    expect(mse.forward([3, 0], [1, 0])).toBe(2) // ½ × 2²
  })

  it('points from the target to the output', () => {
    expect(mse.backward([3, 0], [1, 1])).toEqual([2, -1])
  })
})

describe('useCategoricalCrossEntropy', () => {
  const cce = useCategoricalCrossEntropy()

  it('is −log(probability of the correct class)', () => {
    expect(cce.forward([0.7, 0.2, 0.1], 0)).toBeCloseTo(-Math.log(0.7), 10)
    expect(cce.forward([0.7, 0.2, 0.1], 2)).toBeCloseTo(-Math.log(0.1), 10)
    expect(Number.isFinite(cce.forward([1, 0, 0], 1))).toBe(true) // clipped, not infinity
  })

  it('gradient is −1/p for the correct class only', () => {
    const d = cce.backward([0.5, 0.25, 0.25], 1)
    expect(d).toEqual([0, -4, 0])
  })

  it('softmax + cross-entropy together give "probability − 1" for the correct class', () => {
    const softmax = useSoftmax()
    const p = softmax.forward([2, 1, 0.1])
    const dSums = softmax.backward(p, cce.backward(p, 0))
    expect(dSums[0]).toBeCloseTo(p[0]! - 1, 10)
    expect(dSums[1]).toBeCloseTo(p[1]!, 10)
    expect(dSums[2]).toBeCloseTo(p[2]!, 10)
  })
})

describe('useAccuracy', () => {
  it('counts how often the highest probability is the correct class', () => {
    expect(useAccuracy([[0.7, 0.3], [0.4, 0.6], [0.1, 0.9]], [0, 0, 1])).toBeCloseTo(2 / 3)
  })
})
