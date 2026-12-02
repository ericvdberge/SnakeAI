import type { BestRun, EpisodeStats } from './useTrainer'
import type { ToWorker, TrainingFrame, TrainingSetup } from './useTrainingWorker'

export interface WeightSnapshot {
  episode: number
  avgScore: number
  weights: Float32Array[]
  activations: Float32Array[]
}

/** The best run plus what's needed to draw its network. */
export interface SavedBestRun<V> extends BestRun<V> {
  sizes: number[]
  observationLabels: string[]
  actionLabels: string[]
  /** The learning curve up to this run (score and 100-game average per episode, at most ~1000 points). */
  curve: { score: number[], avgScore: number[] }
}

/**
 * Dashboard side of training: owns the worker and exposes reactive training state.
 * `createWorker` builds a worker whose entry calls useTrainingWorker().
 * Call it once and share the result (see useSnakeTraining), so training keeps running across pages.
 * With `storageKey`, the best run is saved in localStorage and restored on the next visit.
 */
export function useTraining<V = unknown>(createWorker: () => Worker, initialSetup: TrainingSetup, storageKey?: string) {
  const frame = shallowRef<TrainingFrame<V> | null>(null)
  const episodes = shallowRef<EpisodeStats[]>([])
  /** Weight snapshots over time, for the replay timeline. */
  const history = shallowRef<WeightSnapshot[]>([])
  const bestRun = shallowRef<SavedBestRun<V> | null>(load())
  const running = ref(false)
  const learning = ref(true)
  const stepsPerTick = ref(2)
  const setup = ref<TrainingSetup>(initialSetup)
  let lastSnapshot = 0

  function load(): SavedBestRun<V> | null {
    try {
      const saved = storageKey ? localStorage.getItem(storageKey) : null
      const run = saved ? JSON.parse(saved) : null
      return run?.curve ? run : null // ignore runs saved by older versions
    }
    catch {
      return null
    }
  }

  function save(run: SavedBestRun<V>) {
    try {
      if (storageKey) localStorage.setItem(storageKey, JSON.stringify(run))
    }
    catch {
      // storage full or blocked: the run is still kept in memory
    }
  }

  function onFrame(f: TrainingFrame<V>) {
    frame.value = f
    if (f.episodes.length) episodes.value = episodes.value.concat(f.episodes).slice(-20_000)
    if (f.bestRun && f.bestRun.score >= (bestRun.value?.score ?? 0)) {
      const every = Math.max(1, Math.ceil(episodes.value.length / 1000))
      const sampled = episodes.value.filter((_, i) => i % every === 0)
      bestRun.value = {
        ...f.bestRun,
        sizes: f.sizes,
        observationLabels: f.observationLabels,
        actionLabels: f.actionLabels,
        curve: { score: sampled.map(e => e.score), avgScore: sampled.map(e => e.avgScore) },
      }
      save(bestRun.value)
    }
    // snapshot the weights every 1.5 s of training (halve the resolution when the timeline is full)
    if (running.value && performance.now() - lastSnapshot > 1500) {
      lastSnapshot = performance.now()
      const kept = history.value.length >= 400 ? history.value.filter((_, i) => i % 2 === 0) : history.value
      history.value = [...kept, { episode: f.episode, avgScore: episodes.value.at(-1)?.avgScore ?? 0, weights: f.weights, activations: f.activations }]
    }
  }

  const worker = createWorker()
  worker.onmessage = event => onFrame(event.data)
  const send = (message: ToWorker) => worker.postMessage(message)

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

  reset()
  setSpeed(stepsPerTick.value)

  return {
    frame,
    episodes,
    history,
    bestRun,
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
