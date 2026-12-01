import { afterEach, describe, expect, it, vi } from 'vitest'
import { useTrainingWorker, type ToWorker, type TrainingFrame } from '../layers/neural/app/composables/useTrainingWorker'
import { useSnakeEnvironment } from '../layers/snake/app/composables/useSnakeEnvironment'

describe('useTrainingWorker', () => {
  afterEach(() => vi.useRealTimers())

  it('sends frames, applies a new setup and trains when running', () => {
    vi.useFakeTimers()
    const frames: TrainingFrame[] = []
    const scope = {
      postMessage: (message: unknown) => frames.push(message as TrainingFrame),
      onmessage: null as ((event: MessageEvent<ToWorker>) => void) | null,
    }
    useTrainingWorker(scope, config => useSnakeEnvironment(config))
    const send = (data: ToWorker) => scope.onmessage!({ data } as MessageEvent<ToWorker>)

    vi.advanceTimersByTime(100)
    expect(frames.length).toBeGreaterThan(0)
    expect(frames.at(-1)!.sizes).toEqual([11, 24, 16, 3])

    send({ type: 'setup', setup: { hiddenLayers: [8], learningRate: 0.001, env: { width: 10, height: 10 } } })
    send({ type: 'speed', stepsPerTick: 10 })
    send({ type: 'run', running: true })
    vi.advanceTimersByTime(500)
    const last = frames.at(-1)!
    expect(last.sizes).toEqual([11, 8, 3])
    expect(last.weights.map(w => w.length)).toEqual([88, 24])
    expect(last.steps).toBeGreaterThan(0)
    expect(last.view.width).toBe(10)
  })
})
