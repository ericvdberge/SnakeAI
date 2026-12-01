import { describe, expect, it } from 'vitest'
import { TURN, useSnakeGame } from '../layers/snake/app/composables/useSnakeGame'
import { DEFAULT_SNAKE_REWARDS, useSnakeEnvironment } from '../layers/snake/app/composables/useSnakeEnvironment'
import { useRandom } from '../layers/neural/app/composables/useNeuralNetwork'

describe('useSnakeGame', () => {
  it('starts in the middle heading right with length 3', () => {
    const g = useSnakeGame({ width: 10, height: 10 })
    expect(g.head()).toEqual({ x: 5, y: 5 })
    expect(g.state.direction).toBe('right')
    expect(g.state.snake).toHaveLength(3)
  })

  it('ignores a reversal into its own neck', () => {
    const g = useSnakeGame({ width: 10, height: 10 })
    g.setDirection('left')
    g.step()
    expect(g.head()).toEqual({ x: 6, y: 5 })
  })

  it('dies on the wall', () => {
    const g = useSnakeGame({ width: 10, height: 10 })
    for (let i = 0; i < 5 && g.state.alive; i++) g.step()
    expect(g.state.alive).toBe(false)
    expect(g.state.deathCause).toBe('wall')
  })

  it('dies when running into itself', () => {
    const g = useSnakeGame({ width: 10, height: 10 })
    g.state.snake = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }]
    g.state.food = { x: 0, y: 0 }
    g.setDirection('down')
    g.step()
    expect(g.state.deathCause).toBe('self')
  })

  it('may move into the cell its tail is leaving', () => {
    const g = useSnakeGame({ width: 10, height: 10 })
    g.state.snake = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 4, y: 5 }]
    g.state.direction = 'up'
    g.state.food = { x: 0, y: 0 }
    g.setDirection('left')
    g.step()
    expect(g.state.alive).toBe(true)
  })

  it('grows and scores when eating, and never places food on the snake', () => {
    const g = useSnakeGame({ width: 10, height: 10, random: useRandom(5) })
    g.state.food = { x: 6, y: 5 }
    expect(g.step()).toEqual({ ate: true, died: false })
    expect(g.state.score).toBe(1)
    expect(g.state.snake).toHaveLength(4)
    expect(g.state.snake.some(p => p.x === g.state.food.x && p.y === g.state.food.y)).toBe(false)
  })

  it('starves after the limit', () => {
    const g = useSnakeGame({ width: 10, height: 10, starvationLimit: 3 })
    g.state.food = { x: 0, y: 0 }
    g.turn(TURN.left)
    g.step()
    g.step()
    g.turn(TURN.left)
    g.step()
    expect(g.state.deathCause).toBe('starved')
  })
})

describe('useSnakeEnvironment', () => {
  it('observes danger, heading and food direction', () => {
    const env = useSnakeEnvironment({ width: 10, height: 10 })
    env.reset()
    env.game.state.food = { x: 8, y: 2 }
    expect(env.observe()).toEqual([0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0])
    env.game.state.snake = [{ x: 9, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 5 }]
    expect(env.observe().slice(0, 3)).toEqual([1, 0, 0])
  })

  it('rewards food and punishes death', () => {
    const env = useSnakeEnvironment({ width: 10, height: 10 })
    env.reset()
    env.game.state.food = { x: 6, y: 5 }
    expect(env.step(TURN.straight).reward).toBe(DEFAULT_SNAKE_REWARDS.food)
    env.game.state.snake = [{ x: 9, y: 5 }, { x: 8, y: 5 }, { x: 7, y: 5 }]
    env.game.state.direction = 'right'
    const last = env.step(TURN.straight)
    expect(last.done).toBe(true)
    expect(last.reward).toBe(DEFAULT_SNAKE_REWARDS.death)
  })
})
