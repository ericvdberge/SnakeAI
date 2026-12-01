/**
 * Replay memory: the agent's notebook of past moves.
 *
 * After every move the agent writes down what happened:
 *   "I saw this, I did that, I got this reward, and then the game looked like this."
 *
 * When it learns, it picks a random handful of old moves instead of only the latest one. If it only
 * learned from the latest moves (which all look alike), it would forget older lessons and overreact
 * to whatever just happened.
 */

/** One remembered move. */
export interface Transition {
  /** What the agent saw (the sensors). */
  state: number[]
  /** Which move it made. */
  action: number
  /** What the game gave for it. */
  reward: number
  /** What the agent saw after the move. */
  nextState: number[]
  /** Did the game end with this move? */
  done: boolean
}

export function useReplayMemory(capacity: number, random: () => number) {
  const moves: Transition[] = []

  return {
    /** Write a move down. When the notebook is full, a random old move makes room. */
    remember(move: Transition) {
      if (moves.length < capacity) moves.push(move)
      else moves[Math.floor(random() * moves.length)] = move
    },

    /** Pick `count` random moves to learn from (the same move can be picked twice). */
    sample(count: number): Transition[] {
      return Array.from({ length: count }, () => moves[Math.floor(random() * moves.length)]!)
    },

    get size() {
      return moves.length
    },
  }
}
