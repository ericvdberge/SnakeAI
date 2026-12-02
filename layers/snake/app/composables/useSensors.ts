import { isDeadly, type SnakeView } from './useSnakeGame'
import { TURN, nextCell, turnDirection, type Point } from './useSnake'

/**
 * The snake's sensors: everything the neural network knows about the game.
 *
 * The network never sees the board as a picture. It only gets 11 yes/no answers (1 = yes, 0 = no):
 *
 *   danger     is the cell ahead / to my right / to my left a wall or my own body?
 *   heading    am I moving up / right / down / left?
 *   apple      is the apple above me / to my right / below me / to my left?
 *
 * "Right" and "left" are from the snake's point of view: if it's heading down, its right is the
 * board's left. That matches the moves the agent can make (straight, turn right, turn left).
 */

export const SENSOR_LABELS = [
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
]

export function useSensors() {
  /** The three cells the snake can move into next. */
  function cellsAround(view: SnakeView): { ahead: Point, right: Point, left: Point } {
    const head = view.snake[0]!
    return {
      ahead: nextCell(head, view.direction),
      right: nextCell(head, turnDirection(view.direction, TURN.right)),
      left: nextCell(head, turnDirection(view.direction, TURN.left)),
    }
  }

  /** Read all 11 sensors. */
  function read(view: SnakeView): number[] {
    const head = view.snake[0]!
    const cells = cellsAround(view)
    const yes = (answer: boolean) => (answer ? 1 : 0)
    return [
      // danger
      yes(isDeadly(view, cells.ahead)),
      yes(isDeadly(view, cells.right)),
      yes(isDeadly(view, cells.left)),
      // heading
      yes(view.direction === 'up'),
      yes(view.direction === 'right'),
      yes(view.direction === 'down'),
      yes(view.direction === 'left'),
      // apple (y grows downwards, so "up" means a smaller y)
      yes(view.food.y < head.y),
      yes(view.food.x > head.x),
      yes(view.food.y > head.y),
      yes(view.food.x < head.x),
    ]
  }

  return { labels: SENSOR_LABELS, cellsAround, read }
}
