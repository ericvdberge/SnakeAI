import { describe, expect, it } from 'vitest'
import { useApple } from '../layers/snake/app/composables/useApple'
import { useRewards } from '../layers/snake/app/composables/useRewards'
import { useSensors } from '../layers/snake/app/composables/useSensors'
import { TURN, turnDirection, useSnake } from '../layers/snake/app/composables/useSnake'
import { useSnakeEnvironment } from '../layers/snake/app/composables/useSnakeEnvironment'
import { useSnakeGame } from '../layers/snake/app/composables/useSnakeGame'
import { useRandom } from '../layers/neural/app/composables/useRandom'

describe('useSnake', () => {
  it('turns relative to its heading', () => {
    expect(turnDirection('up', TURN.right)).toBe('right')
    expect(turnDirection('up', TURN.left)).toBe('left')
    expect(turnDirection('left', TURN.right)).toBe('up')
    expect(turnDirection('down', TURN.straight)).toBe('down')
  })

  it('moves by adding a head and dropping the tail, and grows when told to', () => {
    const snake = useSnake()
    snake.reset(5, 5)
    snake.moveTo(snake.nextHead(), false)
    expect(snake.body).toEqual([{ x: 6, y: 5 }, { x: 5, y: 5 }, { x: 4, y: 5 }])
    snake.moveTo(snake.nextHead(), true)
    expect(snake.body).toHaveLength(4)
  })

  it('ignores steering straight back into its neck', () => {
    const snake = useSnake()
    snake.reset(5, 5)
    snake.steer('left')
    expect(snake.nextHead()).toEqual({ x: 6, y: 5 })
  })
})

describe('useApple', () => {
  it('never lands on the snake', () => {
    const apple = useApple(2, 2, useRandom(1))
    apple.place([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }])
    expect(apple.position).toEqual({ x: 0, y: 1 }) // the only free cell
  })
})

describe('useSnakeGame', () => {
  it('starts in the middle heading right with length 3', () => {
    const game = useSnakeGame({ width: 10, height: 10 })
    expect(game.snake.head()).toEqual({ x: 5, y: 5 })
    expect(game.snake.direction).toBe('right')
    expect(game.snake.body).toHaveLength(3)
  })

  it('ends on the wall', () => {
    const game = useSnakeGame({ width: 10, height: 10 })
    game.apple.position = { x: 0, y: 0 }
    for (let i = 0; i < 5; i++) game.step()
    expect(game.alive).toBe(false)
    expect(game.deathCause).toBe('wall')
  })

  it('ends when the snake runs into itself', () => {
    const game = useSnakeGame({ width: 10, height: 10 })
    game.snake.body = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }]
    game.apple.position = { x: 0, y: 0 }
    game.snake.steer('down')
    game.step()
    expect(game.deathCause).toBe('self')
  })

  it('lets the head move into the cell the tail is leaving', () => {
    const game = useSnakeGame({ width: 10, height: 10 })
    game.snake.body = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 4, y: 5 }]
    game.snake.direction = 'up'
    game.apple.position = { x: 0, y: 0 }
    game.snake.steer('left')
    game.step()
    expect(game.alive).toBe(true)
  })

  it('scores and grows when eating', () => {
    const game = useSnakeGame({ width: 10, height: 10, random: useRandom(5) })
    game.apple.position = { x: 6, y: 5 }
    expect(game.step()).toEqual({ ate: true, died: false })
    expect(game.score).toBe(1)
    expect(game.snake.body).toHaveLength(4)
  })

  it('starves after too many steps without food', () => {
    const game = useSnakeGame({ width: 10, height: 10, starvationLimit: 3 })
    game.apple.position = { x: 0, y: 0 }
    game.snake.turn(TURN.left) // up
    game.step()
    game.step()
    game.snake.turn(TURN.left) // left
    game.step()
    expect(game.deathCause).toBe('starved')
  })
})

describe('useSensors', () => {
  const sensors = useSensors()

  it('reads danger, heading and apple direction', () => {
    const game = useSnakeGame({ width: 10, height: 10 })
    game.apple.position = { x: 8, y: 2 } // up and to the right of the head (5, 5)
    expect(sensors.read(game.view())).toEqual([0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0])
  })

  it('sees the wall ahead, from the snake\'s point of view', () => {
    const game = useSnakeGame({ width: 10, height: 10 })
    game.snake.body = [{ x: 9, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 5 }] // heading right, at the right wall
    expect(sensors.read(game.view()).slice(0, 3)).toEqual([1, 0, 0])
    game.snake.body = [{ x: 9, y: 0 }, { x: 8, y: 0 }, { x: 7, y: 0 }] // top-right corner: wall ahead and on its left
    expect(sensors.read(game.view()).slice(0, 3)).toEqual([1, 0, 1])
  })
})

describe('useRewards', () => {
  it('rewards apples, punishes crashes, and hints at the right direction', () => {
    const rewards = useRewards()
    expect(rewards.rewardFor({ ate: true, died: false, closer: true })).toBe(10)
    expect(rewards.rewardFor({ ate: false, died: true, closer: true })).toBe(-10)
    expect(rewards.rewardFor({ ate: false, died: false, closer: true })).toBe(0.1)
    expect(rewards.rewardFor({ ate: false, died: false, closer: false })).toBe(-0.15)
  })
})

describe('useSnakeEnvironment', () => {
  it('turns a move into new sensors, a reward and done', () => {
    const env = useSnakeEnvironment({ width: 10, height: 10 })
    env.reset()
    env.game.apple.position = { x: 6, y: 5 }
    expect(env.step(TURN.straight)).toMatchObject({ reward: 10, done: false, score: 1 })
    env.game.snake.body = [{ x: 9, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 5 }]
    env.game.snake.direction = 'right'
    expect(env.step(TURN.straight)).toMatchObject({ reward: -10, done: true })
  })
})
