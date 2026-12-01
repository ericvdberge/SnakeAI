/**
 * Framework-free snake game logic as a composable (closure over a plain state object).
 * Used by the human-playable page, the RL environment inside the training Web Worker and the tests,
 * so it must not use Vue or Nuxt APIs.
 */

export interface Point {
  x: number
  y: number
}

export type Direction = 'up' | 'right' | 'down' | 'left'

/** Clockwise order, so "turn right" is +1 and "turn left" is -1 (mod 4). */
export const DIRECTIONS: readonly Direction[] = ['up', 'right', 'down', 'left']

export const DIRECTION_VECTORS: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
}

/** Relative moves used by the agent: 0 keep going, 1 turn right, 2 turn left. */
export const TURN = { straight: 0, right: 1, left: 2 } as const
export type Turn = typeof TURN[keyof typeof TURN]

export type DeathCause = 'wall' | 'self' | 'starved' | 'won'

export interface SnakeConfig {
  width?: number
  height?: number
  /** Steps without food before the game ends; defaults to width * height. */
  starvationLimit?: number
  /** Injectable random source (0 <= r < 1) for reproducible games. */
  random?: () => number
}

export interface SnakeState {
  /** Head first. */
  snake: Point[]
  food: Point
  direction: Direction
  /** Direction queued by input; applied on the next step so two quick key presses can't reverse the snake. */
  pendingDirection: Direction | null
  score: number
  steps: number
  stepsSinceFood: number
  alive: boolean
  deathCause: DeathCause | null
}

/** A plain, serialisable picture of the board: what views and the worker send around. */
export interface SnakeView {
  width: number
  height: number
  snake: Point[]
  food: Point
  direction: Direction
  score: number
  steps: number
  alive: boolean
  deathCause: DeathCause | null
}

export interface StepOutcome {
  ate: boolean
  died: boolean
}

export function turnDirection(direction: Direction, turn: Turn): Direction {
  const index = DIRECTIONS.indexOf(direction)
  const delta = turn === TURN.right ? 1 : turn === TURN.left ? 3 : 0
  return DIRECTIONS[(index + delta) % 4]!
}

export function isOpposite(a: Direction, b: Direction): boolean {
  return Math.abs(DIRECTIONS.indexOf(a) - DIRECTIONS.indexOf(b)) === 2
}

export function useSnakeGame(config: SnakeConfig = {}) {
  const width = config.width ?? 20
  const height = config.height ?? 20
  const starvationLimit = config.starvationLimit ?? width * height
  const random = config.random ?? Math.random

  const state: SnakeState = {
    snake: [],
    food: { x: 0, y: 0 },
    direction: 'right',
    pendingDirection: null,
    score: 0,
    steps: 0,
    stepsSinceFood: 0,
    alive: true,
    deathCause: null,
  }

  const head = () => state.snake[0]!

  const isOutside = (p: Point) => p.x < 0 || p.y < 0 || p.x >= width || p.y >= height

  /**
   * Would moving the head onto `p` next step kill the snake?
   * The tail cell is free because the tail moves away in the same step.
   */
  function isDeadly(p: Point): boolean {
    if (isOutside(p)) return true
    const lastIndex = state.snake.length - 1
    for (let i = 0; i < lastIndex; i++) {
      const s = state.snake[i]!
      if (s.x === p.x && s.y === p.y) return true
    }
    return false
  }

  function placeFood() {
    const occupied = new Set(state.snake.map(p => p.y * width + p.x))
    const free: number[] = []
    for (let i = 0; i < width * height; i++) if (!occupied.has(i)) free.push(i)
    const cell = free[Math.floor(random() * free.length)]!
    state.food = { x: cell % width, y: Math.floor(cell / width) }
  }

  function die(cause: DeathCause) {
    state.alive = false
    state.deathCause = cause
  }

  function reset() {
    const cx = Math.floor(width / 2)
    const cy = Math.floor(height / 2)
    state.snake = [{ x: cx, y: cy }, { x: cx - 1, y: cy }, { x: cx - 2, y: cy }]
    state.direction = 'right'
    state.pendingDirection = null
    state.score = 0
    state.steps = 0
    state.stepsSinceFood = 0
    state.alive = true
    state.deathCause = null
    placeFood()
  }

  /** Absolute steering (keyboard). Reversing into the neck is ignored. */
  function setDirection(direction: Direction) {
    if (!isOpposite(direction, state.direction)) state.pendingDirection = direction
  }

  /** Relative steering (agent). */
  function turn(t: Turn) {
    state.pendingDirection = turnDirection(state.direction, t)
  }

  function step(): StepOutcome {
    if (!state.alive) return { ate: false, died: true }

    if (state.pendingDirection) {
      state.direction = state.pendingDirection
      state.pendingDirection = null
    }

    const v = DIRECTION_VECTORS[state.direction]
    const next = { x: head().x + v.x, y: head().y + v.y }
    state.steps++
    state.stepsSinceFood++

    if (isDeadly(next)) {
      die(isOutside(next) ? 'wall' : 'self')
      return { ate: false, died: true }
    }

    const ate = next.x === state.food.x && next.y === state.food.y
    state.snake.unshift(next)
    if (ate) {
      state.score++
      state.stepsSinceFood = 0
      if (state.snake.length === width * height) {
        die('won')
        return { ate: true, died: true }
      }
      placeFood()
    }
    else {
      state.snake.pop()
    }

    if (state.stepsSinceFood >= starvationLimit) {
      die('starved')
      return { ate, died: true }
    }
    return { ate, died: false }
  }

  function view(): SnakeView {
    return {
      width,
      height,
      snake: state.snake.map(p => ({ x: p.x, y: p.y })),
      food: { ...state.food },
      direction: state.direction,
      score: state.score,
      steps: state.steps,
      alive: state.alive,
      deathCause: state.deathCause,
    }
  }

  reset()

  return { width, height, state, head, isOutside, isDeadly, reset, setDirection, turn, step, view }
}

export type SnakeGame = ReturnType<typeof useSnakeGame>
