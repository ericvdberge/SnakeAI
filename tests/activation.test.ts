import { describe, expect, it } from 'vitest'
import { useActivationFunction, type ActivationName } from '../layers/neural/app/composables/useActivationFunction'

describe('useActivationFunction', () => {
  it('relu turns negatives into 0', () => {
    expect(useActivationFunction('relu').forward([-2, 0, 3])).toEqual([0, 0, 3])
  })

  it('sigmoid squashes into 0..1 with 0 → 0.5', () => {
    const [low, mid, high] = useActivationFunction('sigmoid').forward([-5, 0, 5])
    expect(mid).toBe(0.5)
    expect(low).toBeCloseTo(0.0067, 4)
    expect(high).toBeCloseTo(0.9933, 4)
  })

  it('tanh squashes into -1..1', () => {
    expect(useActivationFunction('tanh').forward([0, 20, -20])).toEqual([0, 1, -1])
  })

  it('linear changes nothing', () => {
    expect(useActivationFunction('linear').forward([-1.5, 2])).toEqual([-1.5, 2])
  })

  it('softmax gives probabilities that add up to 1, biggest sum biggest probability', () => {
    const p = useActivationFunction('softmax').forward([2, 1, 0.1])
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10)
    expect(p[0]).toBeCloseTo(0.659, 3)
    expect(p[1]).toBeCloseTo(0.242, 3)
    expect(p[2]).toBeCloseTo(0.099, 3)
    // huge sums must not overflow
    expect(useActivationFunction('softmax').forward([1000, 1000])).toEqual([0.5, 0.5])
  })

  // backward() must match "nudge each sum a tiny bit and see how a loss changes".
  // We use loss = Σ c[i] × output[i], so dLoss/dOutput is simply c.
  it.each<ActivationName>(['relu', 'sigmoid', 'tanh', 'linear', 'softmax'])('%s backward matches numerical slopes', (name) => {
    const activation = useActivationFunction(name)
    const sums = [0.3, -1.2, 2.1, -0.4]
    const c = [0.5, -2, 1, 3]
    const loss = (s: number[]) => activation.forward(s).reduce((total, y, i) => total + c[i]! * y, 0)

    const dSums = activation.backward(activation.forward(sums), c)

    sums.forEach((sum, i) => {
      const plus = [...sums]
      const minus = [...sums]
      plus[i] = sum + 1e-6
      minus[i] = sum - 1e-6
      const numeric = (loss(plus) - loss(minus)) / 2e-6
      expect(dSums[i]).toBeCloseTo(numeric, 5)
    })
  })
})
