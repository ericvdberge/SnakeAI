import { useRewards, type Rewards } from './useRewards'
import { useSensors } from './useSensors'
import { useSnakeGame, type SnakeGameOptions, type SnakeView } from './useSnakeGame'
import type { Point, Turn } from './useSnake'

/**
 * The snake game as the agent experiences it: sensors in, a move out, a reward back.
 *
 *   reset()       → start a new game, returns the sensors
 *   step(move)    → make a move (0 straight, 1 turn right, 2 turn left),
 *                   returns the new sensors, the reward, and whether the game is over
 *
 * This is the only connection between the snake and the neural layer: the trainer only needs
 * these few functions, so it could learn any other game with the same shape.
 */

export const MOVE_LABELS = ['Straight', 'Turn right', 'Turn left']

export function useSnakeEnvironment(options: SnakeGameOptions & { rewards?: Partial<Rewards> } = {}) {
  const game = useSnakeGame(options)
  const sensors = useSensors()
  const rewards = useRewards(options.rewards)
  const distanceToApple = (head: Point) => Math.abs(head.x - game.apple.position.x) + Math.abs(head.y - game.apple.position.y)

  return {
    game,
    observationLabels: sensors.labels,
    actionLabels: MOVE_LABELS,

    reset(): number[] {
      game.reset()
      return sensors.read(game.view())
    },

    step(move: number) {
      const before = distanceToApple(game.snake.head())
      game.snake.turn(move as Turn)
      const { ate, died } = game.step()
      const closer = distanceToApple(game.snake.head()) < before
      const reward = rewards.rewardFor({ ate, died: died && game.deathCause !== 'won', closer })
      return { observation: sensors.read(game.view()), reward, done: died, score: game.score }
    },

    view: (): SnakeView => game.view(),
  }
}
