import { describe, expect, it } from 'vitest'
import { useDQNAgent } from '../layers/neural/app/composables/useDQNAgent'
import { useNeuralNetwork, useRandom } from '../layers/neural/app/composables/useNeuralNetwork'
import { useTrainer } from '../layers/neural/app/composables/useTrainer'
import { useSnakeEnvironment } from '../layers/snake/app/composables/useSnakeEnvironment'

describe('useDQNAgent', () => {
  it('learns a one-step bandit: action 1 pays, others do not', () => {
    const net = useNeuralNetwork(2).dense(8).dense(3, 'linear').build({ seed: 4, learningRate: 0.05 })
    const agent = useDQNAgent(net, { warmup: 32, batchSize: 32, seed: 4 })
    const random = useRandom(9)
    for (let i = 0; i < 1500; i++) {
      const state = [random(), 1]
      const action = Math.floor(random() * 3)
      agent.remember({ state, action, reward: action === 1 ? 1 : 0, nextState: state, done: true })
    }
    expect(agent.act([0.5, 1], false).action).toBe(1)
  })

  it('decays epsilon per episode down to the floor', () => {
    const agent = useDQNAgent(useNeuralNetwork(2).dense(2, 'linear').build(), { epsilonStart: 1, epsilonEnd: 0.1, epsilonDecay: 0.5 })
    for (let i = 0; i < 10; i++) agent.endEpisode()
    expect(agent.epsilon).toBe(0.1)
  })
})

describe('useTrainer on snake', () => {
  // Integration check: the full pipeline gets clearly better than random play.
  it('improves the average score within 150 episodes', { timeout: 120_000 }, () => {
    const env = useSnakeEnvironment({ width: 10, height: 10, random: useRandom(2) })
    const net = useNeuralNetwork(11).dense(24).dense(16).dense(3, 'linear').build({ seed: 2, learningRate: 0.03 })
    const trainer = useTrainer(env, useDQNAgent(net, { seed: 2, epsilonDecay: 0.97 }))
    const scores: number[] = []
    while (trainer.episode < 150) {
      const stats = trainer.step()
      if (stats) scores.push(stats.score)
    }
    const late = scores.slice(-30)
    expect(late.reduce((a, b) => a + b, 0) / late.length).toBeGreaterThan(5)
  })
})
