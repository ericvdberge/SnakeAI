import { describe, expect, it } from 'vitest'
import { useDQNAgent } from '../layers/neural/app/composables/useDQNAgent'
import { bestAction, useEpsilonGreedy } from '../layers/neural/app/composables/useEpsilonGreedy'
import { useNeuralNetwork } from '../layers/neural/app/composables/useNeuralNetwork'
import { useRandom } from '../layers/neural/app/composables/useRandom'
import { useReplayMemory } from '../layers/neural/app/composables/useReplayMemory'
import { useTrainer } from '../layers/neural/app/composables/useTrainer'
import { useSnakeEnvironment } from '../layers/snake/app/composables/useSnakeEnvironment'

const move = (n: number) => ({ state: [n], action: 0, reward: n, nextState: [n], done: false })

describe('useReplayMemory', () => {
  it('remembers moves and samples from them', () => {
    const memory = useReplayMemory(10, useRandom(1))
    for (let i = 0; i < 4; i++) memory.remember(move(i))
    expect(memory.size).toBe(4)
    for (const m of memory.sample(20)) expect([0, 1, 2, 3]).toContain(m.reward)
  })

  it('never grows past its capacity', () => {
    const memory = useReplayMemory(3, useRandom(1))
    for (let i = 0; i < 10; i++) memory.remember(move(i))
    expect(memory.size).toBe(3)
  })
})

describe('useEpsilonGreedy', () => {
  it('picks the best move when not exploring', () => {
    const exploration = useEpsilonGreedy({ start: 1, end: 0.01, decay: 0.9 }, useRandom(1))
    expect(bestAction([1, 5, 2])).toBe(1)
    expect(exploration.choose([1, 5, 2], false)).toEqual({ action: 1, explored: false })
  })

  it('always explores at epsilon 1, and decays down to the floor', () => {
    const exploration = useEpsilonGreedy({ start: 1, end: 0.1, decay: 0.5 }, useRandom(1))
    expect(exploration.choose([1, 5, 2]).explored).toBe(true)
    for (let i = 0; i < 10; i++) exploration.decay()
    expect(exploration.epsilon).toBe(0.1)
  })
})

describe('useDQNAgent', () => {
  it('learns a one-step bandit: move 1 pays, the others do not', () => {
    const network = useNeuralNetwork(2).dense(8).dense(3, 'linear').build({ seed: 4, learningRate: 0.05 })
    const agent = useDQNAgent(network, { warmup: 32, batchSize: 32, seed: 4 })
    const random = useRandom(9)
    for (let i = 0; i < 1500; i++) {
      const state = [random(), 1]
      const action = Math.floor(random() * 3)
      agent.remember({ state, action, reward: action === 1 ? 1 : 0, nextState: state, done: true })
    }
    expect(agent.act([0.5, 1], false).action).toBe(1)
  })
})

describe('useTrainer on snake', () => {
  // Integration check: the full pipeline gets clearly better than random play.
  it('improves the average score within 150 episodes', { timeout: 120_000 }, () => {
    const env = useSnakeEnvironment({ width: 10, height: 10, random: useRandom(2) })
    const network = useNeuralNetwork(11).dense(24).dense(16).dense(3, 'linear').build({ seed: 2, learningRate: 0.03 })
    const trainer = useTrainer(env, useDQNAgent(network, { seed: 2, epsilonDecay: 0.97 }))
    const scores: number[] = []
    while (trainer.episode < 150) {
      const stats = trainer.step()
      if (stats) scores.push(stats.score)
    }
    const late = scores.slice(-30)
    expect(late.reduce((a, b) => a + b, 0) / late.length).toBeGreaterThan(5)
  })

  it('records the best episode move by move', () => {
    const env = useSnakeEnvironment({ width: 8, height: 8, random: useRandom(3) })
    const trainer = useTrainer(env, useDQNAgent(useNeuralNetwork(11).dense(8).dense(3, 'linear').build({ seed: 3 }), { seed: 3 }))
    let best = -1
    while (trainer.episode < 30) {
      const stats = trainer.step()
      if (stats) best = Math.max(best, stats.score)
    }
    const run = trainer.bestRun!
    expect(run.score).toBe(best)
    expect(run.steps.length).toBeGreaterThan(0)
    expect(run.finalView.alive).toBe(false)
    expect(run.steps[0]!.activations.map(a => a.length)).toEqual([11, 8, 3])
    expect(run.weights.map(w => w.length)).toEqual([8, 3])
    expect(run.biases.map(b => b.length)).toEqual([8, 3])
  })
})
