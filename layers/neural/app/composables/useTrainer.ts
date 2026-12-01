import type { DQNAgent } from './useDQNAgent'

/** Any game with this shape can be trained on (the snake layer's useSnakeEnvironment matches it). */
export interface Environment<V = unknown> {
  observationLabels: readonly string[]
  actionLabels: readonly string[]
  reset: () => number[]
  step: (action: number) => { observation: number[], reward: number, done: boolean, score: number }
  /** Serialisable picture of the game, for live rendering. */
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

/** Plays episodes of `env` with `agent`. Call step() in a loop; it reports finished episodes. */
export function useTrainer<V>(env: Environment<V>, agent: DQNAgent) {
  let state = env.reset()
  let episode = 0
  let steps = 0
  let best = 0
  let episodeSteps = 0
  let losses: number[] = []
  const scores: number[] = []
  let last = agent.act(state, false)

  /** One move. learn=false plays greedily without exploring or training (demo mode). */
  function step(learn = true): EpisodeStats | null {
    last = agent.act(state, learn)
    const result = env.step(last.action)
    if (learn) {
      const loss = agent.remember({ state, action: last.action, reward: result.reward, nextState: result.observation, done: result.done })
      if (loss !== null) losses.push(loss)
    }
    steps++
    episodeSteps++
    state = result.observation
    if (!result.done) return null

    episode++
    best = Math.max(best, result.score)
    scores.push(result.score)
    if (scores.length > 100) scores.shift()
    const stats: EpisodeStats = {
      episode,
      score: result.score,
      steps: episodeSteps,
      epsilon: agent.epsilon,
      loss: losses.length ? losses.reduce((a, b) => a + b, 0) / losses.length : null,
      avgScore: scores.reduce((a, b) => a + b, 0) / scores.length,
      best,
    }
    if (learn) agent.endEpisode()
    episodeSteps = 0
    losses = []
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
    get episode() {
      return episode
    },
    get steps() {
      return steps
    },
  }
}
