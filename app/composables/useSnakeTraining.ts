import type { SnakeView } from '../../layers/snake/app/composables/useSnakeGame'

let training: ReturnType<typeof useTraining<SnakeView>> | null = null

/**
 * Wires the neural layer's training to the snake game through the worker in app/workers.
 * One shared instance, so training keeps running while you switch between the dashboard and /learn.
 */
export function useSnakeTraining() {
  training ??= useTraining<SnakeView>(
    () => new Worker(new URL('../workers/snakeTraining.worker.ts', import.meta.url), { type: 'module' }),
    { hiddenLayers: [24, 16], learningRate: 0.03, env: { width: 15, height: 15 } },
    'snake-ai:best-run',
  )
  return training
}
