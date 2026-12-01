import { bestAction, useEpsilonGreedy } from './useEpsilonGreedy'
import { useMeanSquaredError } from './useMeanSquaredError'
import type { Network } from './useNeuralNetwork'
import { useRandom } from './useRandom'
import { useReplayMemory, type Transition } from './useReplayMemory'

/**
 * The agent: the player that decides the moves and learns from what happens (Deep Q-learning).
 *
 * Its network takes what the agent sees and answers, for every possible move:
 * "how many points will this move bring from now on?" These answers are called Q-values, e.g.
 *
 *   Straight 3.2   Turn right 2.1   Turn left −9.8   (turning left crashes into a wall)
 *
 * Every turn:
 *   1. act()      ask the network for Q-values, pick a move (sometimes a random one, to explore)
 *   2. remember() write down what happened in the replay memory
 *   3. learn()    take random old moves and train the network to predict their real value:
 *
 *                   real value = reward + gamma × best Q-value of the next state
 *
 *                 "what I got right now, plus a bit less than the best I can expect afterwards".
 *                 This is how the +10 of an apple slowly flows back to the moves that led to it.
 */

export interface DQNOptions {
  /** gamma: how much future points count (0 = only now, close to 1 = far ahead). */
  gamma: number
  /** How many remembered moves to learn from at once. */
  batchSize: number
  /** How many moves the replay memory holds. */
  memorySize: number
  /** How many moves to collect before learning starts. */
  warmup: number
  /** Update the target network every N learning steps (see below). */
  targetSyncEvery: number
  /** Exploration: epsilon starts here, shrinks by `epsilonDecay` per game, down to `epsilonEnd`. */
  epsilonStart: number
  epsilonEnd: number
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

export function useDQNAgent(network: Network, overrides: Partial<DQNOptions> = {}) {
  const options = { ...DEFAULT_DQN_OPTIONS, ...overrides }
  const random = useRandom(options.seed)
  const memory = useReplayMemory(options.memorySize, random)
  const exploration = useEpsilonGreedy({ start: options.epsilonStart, end: options.epsilonEnd, decay: options.epsilonDecay }, random)
  const loss = useMeanSquaredError()

  // The target network is a frozen copy of the network, used to compute the "real value" targets.
  // It's only updated every `targetSyncEvery` learning steps; otherwise the network would be
  // chasing a target that moves every time it learns.
  const targetNetwork = network.clone()
  let learnSteps = 0

  /** 1. Pick a move for this state. */
  function act(state: number[], explore = true) {
    const activations = network.forward(state) // every layer's outputs, used by the visualisation
    const qValues = activations.at(-1)!
    const { action, explored } = exploration.choose(qValues, explore)
    return { action, qValues, activations, explored }
  }

  /** 3. Learn from a random handful of remembered moves. Returns the loss. */
  function learn(): number {
    const moves = memory.sample(options.batchSize)

    const examples = moves.map(({ state, action, reward, nextState, done }) => {
      // What was this move really worth? The reward, plus (if the game went on) the discounted value
      // of the best next move. The network picks that next move; the target network scores it
      // (that split is called "Double DQN" and avoids being too optimistic).
      let realValue = reward
      if (!done) {
        const nextMove = bestAction(network.predict(nextState))
        realValue += options.gamma * targetNetwork.predict(nextState)[nextMove]!
      }

      // The target is the network's current answer, with only the move that was made changed.
      // The other moves didn't happen, so we have nothing to correct there (their error is 0).
      // We move at most 1 point towards the real value per step, which keeps learning calm.
      const target = network.predict(state)
      target[action]! += Math.max(-1, Math.min(1, realValue - target[action]!))
      return { input: state, target }
    })

    const averageLoss = network.train(examples, loss)
    learnSteps++
    if (learnSteps % options.targetSyncEvery === 0) targetNetwork.copyFrom(network)
    return averageLoss
  }

  /** 2. Write a move down, and learn once there's enough experience. Returns the loss if it learned. */
  function remember(move: Transition): number | null {
    memory.remember(move)
    const enoughExperience = memory.size >= Math.max(options.warmup, options.batchSize)
    return enoughExperience ? learn() : null
  }

  return {
    network,
    options,
    act,
    remember,
    learn,
    /** Call after every game: explore a little less. */
    endEpisode: () => exploration.decay(),
    get epsilon() {
      return exploration.epsilon
    },
    get updates() {
      return learnSteps
    },
    get memorySize() {
      return memory.size
    },
  }
}

export type DQNAgent = ReturnType<typeof useDQNAgent>
