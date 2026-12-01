import { useRandom, type Network } from './useNeuralNetwork'

/**
 * Deep Q-learning: teach a network to predict, for a game state, how much future reward each action
 * will bring (its "Q-value"). The agent then simply picks the action with the highest Q-value.
 *
 * Where do the training targets come from? From experience:
 *   Q(state, action)  should be  reward + gamma × best Q-value of the next state
 * i.e. "what I got right now, plus (a bit less than) the best I can expect afterwards".
 *
 * Extra tricks that make it stable:
 *  - epsilon-greedy: sometimes play a random move, to explore (less and less over time),
 *  - replay memory: learn from a random mix of past moves, not just the latest one,
 *  - target network: a frozen copy of the network, synced now and then, to compute the targets,
 *  - Double DQN: the network picks the best next action, the target network scores it.
 */

export interface DQNOptions {
  /** How much future rewards count (0 = only now, close to 1 = far future). */
  gamma: number
  batchSize: number
  memorySize: number
  /** Moves to collect before learning starts. */
  warmup: number
  /** Copy the network into the target network every N training steps. */
  targetSyncEvery: number
  epsilonStart: number
  epsilonEnd: number
  /** Multiplied into epsilon after every episode. */
  epsilonDecay: number
  seed?: number
}

export const DEFAULT_DQN_OPTIONS: DQNOptions = {
  gamma: 0.9,
  batchSize: 32,
  memorySize: 50_000,
  warmup: 500,
  targetSyncEvery: 250,
  epsilonStart: 1,
  epsilonEnd: 0.01,
  epsilonDecay: 0.985,
}

/** One remembered move. */
export interface Transition {
  state: number[]
  action: number
  reward: number
  nextState: number[]
  done: boolean
}

/** Index of the largest number. */
export const argmax = (values: number[]) => values.indexOf(Math.max(...values))

export function useDQNAgent(network: Network, overrides: Partial<DQNOptions> = {}) {
  const options = { ...DEFAULT_DQN_OPTIONS, ...overrides }
  const random = useRandom(options.seed)
  const targetNetwork = network.clone()
  const actionCount = network.sizes.at(-1)!
  const memory: Transition[] = []
  let epsilon = options.epsilonStart
  let updates = 0

  /** Pick a move: random with probability epsilon (when exploring), otherwise the best Q-value. */
  function act(state: number[], explore = true) {
    const activations = network.forward(state) // every layer's output, for the visualisation
    const qValues = activations.at(-1)!
    const explored = explore && random() < epsilon
    const action = explored ? Math.floor(random() * actionCount) : argmax(qValues)
    return { action, qValues, activations, explored }
  }

  /** Train on a random batch of remembered moves. Returns the loss. */
  function learn(): number {
    const batch = Array.from({ length: options.batchSize }, () => memory[Math.floor(random() * memory.length)]!)

    const examples = batch.map(({ state, action, reward, nextState, done }) => {
      // What should Q(state, action) have been?
      let goal = reward
      if (!done) {
        const bestNextAction = argmax(network.predict(nextState))
        goal += options.gamma * targetNetwork.predict(nextState)[bestNextAction]!
      }
      // Target = the network's current guess, with only the taken action moved towards the goal
      // (by at most 1 per step, which keeps learning stable). The other actions get no error.
      const target = network.predict(state)
      target[action]! += Math.max(-1, Math.min(1, goal - target[action]!))
      return { input: state, target }
    })

    const loss = network.train(examples)
    if (++updates % options.targetSyncEvery === 0) targetNetwork.copyFrom(network)
    return loss
  }

  /** Remember a move, and learn once there's enough experience. Returns the loss if it learned. */
  function remember(transition: Transition): number | null {
    // when memory is full, a random old move makes room for the new one
    if (memory.length < options.memorySize) memory.push(transition)
    else memory[Math.floor(random() * memory.length)] = transition
    return memory.length >= Math.max(options.warmup, options.batchSize) ? learn() : null
  }

  /** Explore a little less after every game. */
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
