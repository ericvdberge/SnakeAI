import type { EpisodeStats } from './useTrainer'
import type { ToWorker, TrainingFrame, TrainingSetup } from './useTrainingWorker'

export interface WeightSnapshot {
  episode: number
  avgScore: number
  weights: Float32Array[]
  activations: Float32Array[]
}

/**
 * Dashboard side of training: owns the worker and exposes reactive training state.
 * `createWorker` builds a worker whose entry calls useTrainingWorker().
 */
export function useTraining<V = unknown>(createWorker: () => Worker, initialSetup: TrainingSetup) {
  const frame = shallowRef<TrainingFrame<V> | null>(null)
  const episodes = shallowRef<EpisodeStats[]>([])
  /** Weight snapshots over time, for the replay timeline. */
  const history = shallowRef<WeightSnapshot[]>([])
  const running = ref(false)
  const learning = ref(true)
  const stepsPerTick = ref(2)
  const setup = ref<TrainingSetup>(initialSetup)
  let worker: Worker | null = null
  let lastSnapshot = 0

  const send = (message: ToWorker) => worker?.postMessage(message)

  function onFrame(f: TrainingFrame<V>) {
    frame.value = f
    if (f.episodes.length) episodes.value = episodes.value.concat(f.episodes).slice(-20_000)
    // snapshot the weights every 1.5 s of training (halve the resolution when the timeline is full)
    if (running.value && performance.now() - lastSnapshot > 1500) {
      lastSnapshot = performance.now()
      const kept = history.value.length >= 400 ? history.value.filter((_, i) => i % 2 === 0) : history.value
      history.value = [...kept, { episode: f.episode, avgScore: episodes.value.at(-1)?.avgScore ?? 0, weights: f.weights, activations: f.activations }]
    }
  }

  function setRunning(value: boolean) {
    running.value = value
    send({ type: 'run', running: value })
  }

  function reset(next: TrainingSetup = setup.value) {
    setup.value = next
    setRunning(false)
    episodes.value = []
    history.value = []
    send({ type: 'setup', setup: toRaw(next) })
  }

  function setSpeed(value: number) {
    stepsPerTick.value = value
    send({ type: 'speed', stepsPerTick: value })
  }

  function setLearning(enabled: boolean) {
    learning.value = enabled
    send({ type: 'learning', enabled })
  }

  onMounted(() => {
    worker = createWorker()
    worker.onmessage = event => onFrame(event.data)
    reset()
    setSpeed(stepsPerTick.value)
  })
  onBeforeUnmount(() => worker?.terminate())

  return {
    frame,
    episodes,
    history,
    running,
    learning,
    stepsPerTick,
    setup,
    start: () => setRunning(true),
    pause: () => setRunning(false),
    toggle: () => setRunning(!running.value),
    reset,
    setSpeed,
    setLearning,
  }
}
