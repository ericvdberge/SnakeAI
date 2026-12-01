import { DIRECTION_VECTORS, TURN, turnDirection, useSnakeGame, type Point, type SnakeConfig, type SnakeView, type Turn } from './useSnakeGame'

/**
 * Reinforcement-learning wrapper around useSnakeGame.
 *
 * It matches the neural layer's `Environment` shape structurally, so the two layers don't import
 * each other; only the app's worker entry wires them together. Framework-free (runs in the worker).
 */

export const SNAKE_ACTION_LABELS = ['Straight', 'Turn right', 'Turn left'] as const

export const SNAKE_OBSERVATION_LABELS = [
  'Danger ahead',
  'Danger right',
  'Danger left',
  'Moving up',
  'Moving right',
  'Moving down',
  'Moving left',
  'Food up',
  'Food right',
  'Food down',
  'Food left',
] as const

export interface SnakeRewards {
  food: number
  death: number
  /** Reward for a step that brings the head closer to the food (Manhattan distance). */
  closer: number
  /** Reward for a step that moves the head away from the food (usually negative). */
  farther: number
}

export const DEFAULT_SNAKE_REWARDS: SnakeRewards = {
  food: 10,
  death: -10,
  closer: 0.1,
  farther: -0.15,
}

export interface SnakeEnvironmentConfig extends SnakeConfig {
  rewards?: Partial<SnakeRewards>
}

const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
const bit = (v: boolean) => (v ? 1 : 0)

export function useSnakeEnvironment(config: SnakeEnvironmentConfig = {}) {
  const game = useSnakeGame(config)
  const rewards = { ...DEFAULT_SNAKE_REWARDS, ...config.rewards }

  /** 11 binary features: danger relative to heading, current heading, food direction. */
  function observe(): number[] {
    const { direction, food } = game.state
    const head = game.head()
    const cellAfter = (t: Turn) => {
      const v = DIRECTION_VECTORS[turnDirection(direction, t)]
      return { x: head.x + v.x, y: head.y + v.y }
    }
    return [
      bit(game.isDeadly(cellAfter(TURN.straight))),
      bit(game.isDeadly(cellAfter(TURN.right))),
      bit(game.isDeadly(cellAfter(TURN.left))),
      bit(direction === 'up'),
      bit(direction === 'right'),
      bit(direction === 'down'),
      bit(direction === 'left'),
      bit(food.y < head.y),
      bit(food.x > head.x),
      bit(food.y > head.y),
      bit(food.x < head.x),
    ]
  }

  function reset(): number[] {
    game.reset()
    return observe()
  }

  function step(action: number) {
    const before = distance(game.head(), game.state.food)
    game.turn(action as Turn)
    const { ate, died } = game.step()

    let reward: number
    if (died && game.state.deathCause !== 'won') reward = rewards.death
    else if (ate) reward = rewards.food
    else reward = distance(game.head(), game.state.food) < before ? rewards.closer : rewards.farther

    return { observation: observe(), reward, done: died, score: game.state.score }
  }

  return {
    observationLabels: SNAKE_OBSERVATION_LABELS as readonly string[],
    actionLabels: SNAKE_ACTION_LABELS as readonly string[],
    game,
    observe,
    reset,
    step,
    view: (): SnakeView => game.view(),
  }
}
