import { useRandom, type Network } from './useNeuralNetwork'

/**
 * Double Deep Q-Network agent around a network from useNeuralNetwork():
 * epsilon-greedy actions, a replay memory, a periodically synced target network, Huber loss.
 */

export interface DQNOptions {
  /** Discount factor for future rewards. */
  gamma: number
  batchSize: number
  memorySize: number
  /** Transitions collected before learning starts. */
  warmup: number
  /** Copy the online network into the target network every N updates. */
  targetSyncEvery: number
  epsilonStart: number
  epsilonEnd: number
  /** Multiplied into epsilon after every episode. */
  epsilonDecay: number
  seed?: number
}

export const DEFAULT_DQN_OPTIONS: DQNOptions = {
  gamma: 0.9,
  batchSize: 64,
  memorySize: 50_000,
  warmup: 500,
  targetSyncEvery: 250,
  epsilonStart: 1,
  epsilonEnd: 0.01,
  epsilonDecay: 0.985,
}

interface Transition {
  state: number[]
  action: number
  reward: number
  nextState: number[]
  done: boolean
}

export const argmax = (values: number[]) => values.reduce((best, v, i) => (v > values[best]! ? i : best), 0)

export function useDQNAgent(network: Network, overrides: Partial<DQNOptions> = {}) {
  const options = { ...DEFAULT_DQN_OPTIONS, ...overrides }
  const random = useRandom(options.seed)
  const target = network.clone()
  const actionCount = network.sizes[network.sizes.length - 1]!
  const memory: Transition[] = []
  let memoryCursor = 0
  let epsilon = options.epsilonStart
  let updates = 0

  /** Epsilon-greedy action. With explore=false it always takes the best known action. */
  function act(state: number[], explore = true) {
    const { output, activations } = network.predict(state)
    const explored = explore && random() < epsilon
    const action = explored ? Math.floor(random() * actionCount) : argmax(output)
    return { action, qValues: output, activations, explored }
  }

  /** One gradient step on a random minibatch from memory. Returns the mean Huber loss. */
  function learn(): number {
    const batch = Array.from({ length: options.batchSize }, () => memory[Math.floor(random() * memory.length)]!)
    const nextStates = batch.map(t => t.nextState)
    const nextOnline = network.forward(nextStates).map(argmax) // online network picks a'
    const nextTarget = target.forward(nextStates) // target network scores it (Double DQN)
    let loss = 0

    network.train(batch.map(t => t.state), outputs => outputs.map((q, s) => {
      const t = batch[s]!
      const goal = t.done ? t.reward : t.reward + options.gamma * nextTarget[s]![nextOnline[s]!]!
      const error = q[t.action]! - goal
      loss += Math.abs(error) <= 1 ? 0.5 * error * error : Math.abs(error) - 0.5
      // Huber gradient, only for the action that was taken
      return q.map((_, a) => (a === t.action ? Math.max(-1, Math.min(1, error)) / batch.length : 0))
    }))

    if (++updates % options.targetSyncEvery === 0) target.copyFrom(network)
    return loss / batch.length
  }

  /** Stores a transition and learns once enough experience is collected. Returns the loss if it learned. */
  function remember(transition: Transition): number | null {
    if (memory.length < options.memorySize) memory.push(transition)
    else memory[memoryCursor] = transition
    memoryCursor = (memoryCursor + 1) % options.memorySize
    return memory.length >= Math.max(options.warmup, options.batchSize) ? learn() : null
  }

  function endEpisode() {
    epsilon = Math.max(options.epsilonEnd, epsilon * options.epsilonDecay)
  }

  return {
    network,
    options,
    act,
    remember,
    learn,
    endEpisode,
    get epsilon() {
      return epsilon
    },
    get updates() {
      return updates
    },
    get memorySize() {
      return memory.length
    },
  }
}

export type DQNAgent = ReturnType<typeof useDQNAgent>
