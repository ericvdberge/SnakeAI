import { useApple } from './useApple'
import { useSnake, type Direction, type Point } from './useSnake'

/**
 * The game rules: a snake and an apple on a board, moved one step at a time.
 *
 * Each step():
 *   1. work out where the head goes next
 *   2. hitting a wall or its own body → game over
 *   3. landing on the apple → +1 point, the snake grows, a new apple appears
 *   4. going too long without eating → game over too ("starved"), so a snake can't loop forever
 *
 * No Vue here: the same rules run in the browser, in the training worker and in the tests.
 */

export type DeathCause = 'wall' | 'self' | 'starved' | 'won'

/** A plain copy of the board, for drawing it and for the sensors. */
export interface SnakeView {
  width: number
  height: number
  /** Head first. */
  snake: Point[]
  food: Point
  direction: Direction
  score: number
  alive: boolean
  deathCause: DeathCause | null
}

/**
 * Would the head die on `cell`? Outside the board, or on the snake's body.
 * The last tail cell is safe: the tail moves away in the same step.
 */
export function isDeadly(board: { width: number, height: number, snake: Point[] }, cell: Point): boolean {
  const outside = cell.x < 0 || cell.y < 0 || cell.x >= board.width || cell.y >= board.height
  const bodyWithoutTail = board.snake.slice(0, -1)
  return outside || bodyWithoutTail.some(part => part.x === cell.x && part.y === cell.y)
}

export interface SnakeGameOptions {
  width?: number
  height?: number
  /** Steps without eating before the game ends (default: one per cell of the board). */
  starvationLimit?: number
  /** Random numbers for placing apples (pass useRandom(seed) to get the same game every time). */
  random?: () => number
}

export function useSnakeGame(options: SnakeGameOptions = {}) {
  const width = options.width ?? 20
  const height = options.height ?? 20
  const starvationLimit = options.starvationLimit ?? width * height
  const snake = useSnake()
  const apple = useApple(width, height, options.random)

  const game = {
    width,
    height,
    snake,
    apple,
    score: 0,
    steps: 0,
    stepsSinceFood: 0,
    alive: true,
    deathCause: null as DeathCause | null,

    /** New game: snake in the middle, a fresh apple, score 0. */
    reset() {
      snake.reset(Math.floor(width / 2), Math.floor(height / 2))
      apple.place(snake.body)
      game.score = 0
      game.steps = 0
      game.stepsSinceFood = 0
      game.alive = true
      game.deathCause = null
    },

    /** Move one step. Tells you whether the snake ate and whether the game ended. */
    step(): { ate: boolean, died: boolean } {
      if (!game.alive) return { ate: false, died: true }
      game.steps++
      game.stepsSinceFood++

      // 1. where does the head go?
      const next = snake.nextHead()

      // 2. crash?
      if (isDeadly({ width, height, snake: snake.body }, next)) {
        const outside = next.x < 0 || next.y < 0 || next.x >= width || next.y >= height
        return game.end(outside ? 'wall' : 'self', false)
      }

      // 3. apple?
      const ate = next.x === apple.position.x && next.y === apple.position.y
      snake.moveTo(next, ate)
      if (ate) {
        game.score++
        game.stepsSinceFood = 0
        if (snake.body.length === width * height) return game.end('won', true) // the board is full!
        apple.place(snake.body)
      }

      // 4. starved?
      if (game.stepsSinceFood >= starvationLimit) return game.end('starved', ate)
      return { ate, died: false }
    },

    end(cause: DeathCause, ate: boolean) {
      game.alive = false
      game.deathCause = cause
      return { ate, died: true }
    },

    view(): SnakeView {
      return {
        width,
        height,
        snake: snake.body.map(p => ({ ...p })),
        food: { ...apple.position },
        direction: snake.direction,
        score: game.score,
        alive: game.alive,
        deathCause: game.deathCause,
      }
    },
  }

  game.reset()
  return game
}

export type SnakeGame = ReturnType<typeof useSnakeGame>
