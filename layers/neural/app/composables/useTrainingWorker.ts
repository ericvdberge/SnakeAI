import { useDQNAgent, type DQNOptions } from './useDQNAgent'
import { useNeuralNetwork } from './useNeuralNetwork'
import { useTrainer, type BestRun, type Environment, type EpisodeStats } from './useTrainer'

/** Settings for a training run, sent from the dashboard to the worker. */
export interface TrainingSetup {
  hiddenLayers: number[]
  learningRate: number
  agent?: Partial<DQNOptions>
  /** Passed to the environment factory (e.g. board size). */
  env?: Record<string, unknown>
}

export type ToWorker =
  | { type: 'setup', setup: TrainingSetup }
  | { type: 'run', running: boolean }
  /** Moves per 16 ms tick (may be fractional); Infinity = as many as fit in the tick. */
  | { type: 'speed', stepsPerTick: number }
  | { type: 'learning', enabled: boolean }

/** What the worker sends ~20 times per second. */
export interface TrainingFrame<V = unknown> {
  sizes: number[]
  observationLabels: string[]
  actionLabels: string[]
  /** Per layer, flattened [neuron][input]. */
  weights: Float32Array[]
  /** Activations of the latest move, input layer first. */
  activations: Float32Array[]
  qValues: number[]
  action: number
  explored: boolean
  view: V
  /** Episodes finished since the previous frame. */
  episodes: EpisodeStats[]
  steps: number
  episode: number
  epsilon: number
  updates: number
  memorySize: number
  /** Only present when a new best episode finished since the previous frame. */
  bestRun?: BestRun<V>
}

export const DEFAULT_SETUP: TrainingSetup = { hiddenLayers: [24, 16], learningRate: 0.03 }

/**
 * Runs training inside a Web Worker. Call it from a worker entry with an environment factory:
 * `useTrainingWorker(self, config => useSnakeEnvironment(config))`. The dashboard side is useTraining().
 */
export function useTrainingWorker<V>(
  scope: { postMessage: (message: unknown) => void, onmessage: ((event: MessageEvent<ToWorker>) => void) | null },
  createEnv: (config: Record<string, unknown>) => Environment<V>,
) {
  let running = false
  let learning = true
  let stepsPerTick = 2
  let budget = 0
  let finished: EpisodeStats[] = []
  let lastFrame = 0
  let sentBestRun: BestRun<V> | null = null
  let trainer = setup(DEFAULT_SETUP)

  function setup({ hiddenLayers, learningRate, agent, env }: TrainingSetup) {
    const environment = createEnv(env ?? {})
    const builder = useNeuralNetwork(environment.observationLabels.length)
    hiddenLayers.forEach(size => builder.dense(size, 'relu'))
    const network = builder.dense(environment.actionLabels.length, 'linear').build({ learningRate })
    finished = []
    return useTrainer(environment, useDQNAgent(network, agent))
  }

  function sendFrame() {
    const { agent, env, last } = trainer
    const frame: TrainingFrame<V> = {
      sizes: agent.network.sizes,
      observationLabels: [...env.observationLabels],
      actionLabels: [...env.actionLabels],
      weights: agent.network.layers.map(l => Float32Array.from(l.weights.flat())),
      activations: last.activations.map(a => Float32Array.from(a)),
      qValues: last.qValues,
      action: last.action,
      explored: last.explored,
      view: env.view(),
      episodes: finished,
      steps: trainer.steps,
      episode: trainer.episode,
      epsilon: agent.epsilon,
      updates: agent.updates,
      memorySize: agent.memorySize,
    }
    if (trainer.bestRun && trainer.bestRun !== sentBestRun) {
      sentBestRun = trainer.bestRun
      frame.bestRun = trainer.bestRun
    }
    finished = []
    scope.postMessage(frame)
  }

  function tick() {
    if (running) {
      // fractional speeds (e.g. 0.2 = one move every 5 ticks) accumulate in a budget
      budget = Math.min(budget + stepsPerTick, Math.max(1, stepsPerTick))
      const start = performance.now()
      while (budget >= 1 && performance.now() - start < 14) {
        budget--
        const stats = trainer.step(learning)
        if (stats) finished.push(stats)
      }
    }
    if (performance.now() - lastFrame > 50) {
      lastFrame = performance.now()
      sendFrame()
    }
    setTimeout(tick, 16)
  }

  scope.onmessage = ({ data }) => {
    if (data.type === 'setup') trainer = setup(data.setup)
    if (data.type === 'run') running = data.running
    if (data.type === 'speed') stepsPerTick = data.stepsPerTick
    if (data.type === 'learning') learning = data.enabled
  }

  tick()
}
