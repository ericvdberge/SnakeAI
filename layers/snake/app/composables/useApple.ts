import type { Point } from './useSnake'

/**
 * The apple: one cell on the board. Eating it gives a point and makes the snake grow.
 * A new apple is placed on a random cell that the snake doesn't cover.
 */
export function useApple(width: number, height: number, random: () => number = Math.random) {
  const apple = {
    position: { x: 0, y: 0 } as Point,

    /** Put the apple on a random free cell. */
    place(snakeBody: Point[]) {
      const taken = new Set(snakeBody.map(p => `${p.x},${p.y}`))
      const free: Point[] = []
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (!taken.has(`${x},${y}`)) free.push({ x, y })
        }
      }
      if (free.length) apple.position = free[Math.floor(random() * free.length)]!
    },
  }
  return apple
}
