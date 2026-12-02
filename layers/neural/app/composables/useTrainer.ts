import type { DQNAgent } from './useDQNAgent'

/** Any game with this shape can be trained on (the snake layer's useSnakeEnvironment matches it). */
export interface Environment<V = unknown> {
  observationLabels: readonly string[]
  actionLabels: readonly string[]
  reset: () => number[]
  step: (action: number) => { observation: number[], reward: number, done: boolean, score: number }
  /** Serialisable picture of the game, for live rendering and replays. */
  view: () => V
}

export interface EpisodeStats {
  episode: number
  score: number
  steps: number
  epsilon: number
  /** Mean loss during the episode (null before learning starts). */
  loss: number | null
  /** Mean score of the last 100 episodes. */
  avgScore: number
  best: number
}

/** One recorded move: what the game looked like, and what the network thought and did. */
export interface RecordedStep<V> {
  view: V
  /** Every layer's output for this state, input first. */
  activations: number[][]
  qValues: number[]
  action: number
  explored: boolean
  reward: number
}

/** The highest-scoring episode so far, move by move. */
export interface BestRun<V> {
  episode: number
  score: number
  steps: RecordedStep<V>[]
  /** The board after the last move. */
  finalView: V
  /** The network's weights and biases at the end of that episode, per layer ([neuron][input] / [neuron]). */
  weights: number[][][]
  biases: number[][]
}

/** Plays episodes of `env` with `agent`. Call step() in a loop; it reports finished episodes. */
export function useTrainer<V>(env: Environment<V>, agent: DQNAgent) {
  let state = env.reset()
  let episode = 0
  let steps = 0
  let best = 0
  let losses: number[] = []
  let recording: RecordedStep<V>[] = []
  let bestRun: BestRun<V> | null = null
  const scores: number[] = []
  let last = agent.act(state, false)

  /** One move. learn=false plays greedily without exploring or training (demo mode). */
  function step(learn = true): EpisodeStats | null {
    const view = env.view()
    last = agent.act(state, learn)
    const result = env.step(last.action)
    recording.push({ view, activations: last.activations, qValues: last.qValues, action: last.action, explored: last.explored, reward: result.reward })
    if (learn) {
      const loss = agent.remember({ state, action: last.action, reward: result.reward, nextState: result.observation, done: result.done })
      if (loss !== null) losses.push(loss)
    }
    steps++
    state = result.observation
    if (!result.done) return null

    episode++
    if (result.score > best || !bestRun) {
      bestRun = {
        episode,
        score: result.score,
        steps: recording,
        finalView: env.view(),
        weights: agent.network.layers.map(l => l.weights.map(w => [...w])),
        biases: agent.network.layers.map(l => [...l.biases]),
      }
    }
    best = Math.max(best, result.score)
    scores.push(result.score)
    if (scores.length > 100) scores.shift()
    const stats: EpisodeStats = {
      episode,
      score: result.score,
      steps: recording.length,
      epsilon: agent.epsilon,
      loss: losses.length ? losses.reduce((a, b) => a + b, 0) / losses.length : null,
      avgScore: scores.reduce((a, b) => a + b, 0) / scores.length,
      best,
    }
    if (learn) agent.endEpisode()
    losses = []
    recording = []
    state = env.reset()
    return stats
  }

  return {
    env,
    agent,
    step,
    /** The most recent decision (action, Q-values, activations). */
    get last() {
      return last
    },
    get bestRun() {
      return bestRun
    },
    get episode() {
      return episode
    },
    get steps() {
      return steps
    },
  }
}
