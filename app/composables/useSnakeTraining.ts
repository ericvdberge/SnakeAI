import type { SnakeView } from '../../layers/snake/app/composables/useSnakeGame'

/** Wires the neural layer's training to the snake game through the worker in app/workers. */
export function useSnakeTraining() {
  return useTraining<SnakeView>(
    () => new Worker(new URL('../workers/snakeTraining.worker.ts', import.meta.url), { type: 'module' }),
    { hiddenLayers: [24, 16], learningRate: 0.001, env: { width: 15, height: 15 } },
  )
}
