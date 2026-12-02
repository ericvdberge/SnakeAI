/**
 * Rewards: the only way the agent finds out what's good and what's bad.
 *
 * Nobody tells the agent "go to the apple" or "avoid walls". It only gets these points after each
 * move, and learns to choose moves that collect as many points as possible.
 */

export interface Rewards {
  /** Eating the apple. */
  food: number
  /** Crashing into a wall or itself (or starving). */
  death: number
  /** A small hint: a step that brings the head closer to the apple… */
  closer: number
  /** …or further away (slightly bigger, so walking in circles doesn't pay off). */
  further: number
}

export const DEFAULT_REWARDS: Rewards = {
  food: 10,
  death: -10,
  closer: 0.1,
  further: -0.15,
}

export function useRewards(overrides: Partial<Rewards> = {}) {
  const rewards = { ...DEFAULT_REWARDS, ...overrides }

  return {
    ...rewards,

    /** Points for what just happened. */
    rewardFor(outcome: { ate: boolean, died: boolean, closer: boolean }): number {
      if (outcome.died) return rewards.death
      if (outcome.ate) return rewards.food
      return outcome.closer ? rewards.closer : rewards.further
    },
  }
}
