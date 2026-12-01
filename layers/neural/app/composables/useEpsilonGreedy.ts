/**
 * Epsilon-greedy: when to try something new, and when to do what seems best.
 *
 * A brand-new network knows nothing, so its "best" move is a random guess anyway. To discover that
 * apples are good and walls are bad, the agent has to try things. So:
 *
 *   with probability epsilon (ε) → pick a random move   (explore)
 *   otherwise                    → pick the best move   (exploit, "greedy")
 *
 * ε starts at 1 (always random) and shrinks after every game, so the agent relies more and more on
 * what it has learned.
 */

/** Index of the highest number: the best move. */
export function bestAction(qValues: number[]): number {
  return qValues.indexOf(Math.max(...qValues))
}

export function useEpsilonGreedy(options: { start: number, end: number, decay: number }, random: () => number) {
  let epsilon = options.start

  return {
    /** Pick a move. With explore = false it always picks the best one (no randomness). */
    choose(qValues: number[], explore = true): { action: number, explored: boolean } {
      if (explore && random() < epsilon) {
        return { action: Math.floor(random() * qValues.length), explored: true }
      }
      return { action: bestAction(qValues), explored: false }
    },

    /** After each game: explore a bit less (but never less than `end`). */
    decay() {
      epsilon = Math.max(options.end, epsilon * options.decay)
    },

    get epsilon() {
      return epsilon
    },
  }
}
