/**
 * The snake itself: its body, the way it's heading, and how it moves.
 *
 * The board is a grid of cells. x goes right, y goes down, (0, 0) is the top-left cell.
 * The body is a list of cells with the head first.
 *
 * Moving works like this: a new head is added in front, and the last tail cell is removed.
 * When the snake eats, the tail stays, so it grows by one cell.
 */

export interface Point {
  x: number
  y: number
}

export type Direction = 'up' | 'right' | 'down' | 'left'

/** The four directions in clockwise order, so "turn right" = next one, "turn left" = previous one. */
export const DIRECTIONS: Direction[] = ['up', 'right', 'down', 'left']

/** How x and y change with one step in each direction. */
export const STEPS: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
}

/**
 * The agent doesn't steer with up/right/down/left but relative to where the snake is heading,
 * like a driver: keep going, turn right, turn left. (So it can never reverse into itself.)
 */
export const TURN = { straight: 0, right: 1, left: 2 } as const
export type Turn = typeof TURN[keyof typeof TURN]

/** Which direction do you face after turning? e.g. heading 'up' + turn right → 'right'. */
export function turnDirection(direction: Direction, turn: Turn): Direction {
  const index = DIRECTIONS.indexOf(direction)
  const change = turn === TURN.right ? 1 : turn === TURN.left ? -1 : 0
  return DIRECTIONS[(index + change + 4) % 4]!
}

/** The cell next to `point` in `direction`. */
export function nextCell(point: Point, direction: Direction): Point {
  return { x: point.x + STEPS[direction].x, y: point.y + STEPS[direction].y }
}

export function useSnake() {
  const snake = {
    /** All cells of the snake, head first. */
    body: [] as Point[],
    direction: 'right' as Direction,
    /** A key press is remembered here and used on the next move (two fast presses can't reverse it). */
    queuedDirection: null as Direction | null,

    head: () => snake.body[0]!,

    /** Start again: 3 cells long at (x, y), heading right. */
    reset(x: number, y: number) {
      snake.body = [{ x, y }, { x: x - 1, y }, { x: x - 2, y }]
      snake.direction = 'right'
      snake.queuedDirection = null
    },

    /** Steer with an absolute direction (keyboard). Reversing straight into the neck is ignored. */
    steer(direction: Direction) {
      const reverse = DIRECTIONS[(DIRECTIONS.indexOf(snake.direction) + 2) % 4]
      if (direction !== reverse) snake.queuedDirection = direction
    },

    /** Steer relative to the current heading (the agent). */
    turn(turn: Turn) {
      snake.queuedDirection = turnDirection(snake.direction, turn)
    },

    /** Where the head goes next (this also applies a queued turn). */
    nextHead(): Point {
      if (snake.queuedDirection) {
        snake.direction = snake.queuedDirection
        snake.queuedDirection = null
      }
      return nextCell(snake.head(), snake.direction)
    },

    /** Move the head onto `cell`. Without `grow`, the tail moves along; with it, the snake gets longer. */
    moveTo(cell: Point, grow: boolean) {
      snake.body.unshift(cell)
      if (!grow) snake.body.pop()
    },
  }
  return snake
}

export type Snake = ReturnType<typeof useSnake>
