import { useKeyInput } from './useKeyInput'
import { useSnakeGame, type SnakeView } from './useSnakeGame'
import type { Direction } from './useSnake'

/** The game for a human player on the /play page: a game loop plus keyboard/swipe controls. */
export function usePlayableSnake(options: { size?: number, stepsPerSecond?: number } = {}) {
  const game = useSnakeGame({ width: options.size ?? 20, height: options.size ?? 20 })
  const view = shallowRef<SnakeView>(game.view())
  const running = ref(false)
  const stepsPerSecond = ref(options.stepsPerSecond ?? 10)
  const best = ref(0)
  let timer: ReturnType<typeof setTimeout> | null = null

  /** The game loop: move one step, redraw, and schedule the next step until the game is over. */
  function tick() {
    game.step()
    view.value = game.view()
    best.value = Math.max(best.value, game.score)
    if (game.alive) timer = setTimeout(tick, 1000 / stepsPerSecond.value)
    else running.value = false
  }

  function pause() {
    running.value = false
    if (timer) clearTimeout(timer)
    timer = null
  }

  function restart() {
    pause()
    game.reset()
    view.value = game.view()
  }

  function start() {
    if (running.value) return
    if (!game.alive) restart()
    running.value = true
    timer = setTimeout(tick, 1000 / stepsPerSecond.value)
  }

  /** An arrow key starts the game (or a new one) and steers. */
  function steer(direction: Direction) {
    if (!game.alive) restart()
    game.snake.steer(direction)
    start()
  }

  const { onTouchStart, onTouchEnd } = useKeyInput(steer, () => (running.value ? pause() : start()))
  onBeforeUnmount(pause)

  return { view, running, best, stepsPerSecond, start, pause, restart, onTouchStart, onTouchEnd }
}
