import { useSnakeGame, type Direction, type SnakeView } from './useSnakeGame'

const KEY_DIRECTIONS: Record<string, Direction> = {
  arrowup: 'up',
  arrowright: 'right',
  arrowdown: 'down',
  arrowleft: 'left',
  w: 'up',
  d: 'right',
  s: 'down',
  a: 'left',
}

/** Human-playable snake for the /play page: keyboard/swipe input and a fixed-rate game loop. */
export function usePlayableSnake(options: { size?: number, stepsPerSecond?: number } = {}) {
  const game = useSnakeGame({ width: options.size ?? 20, height: options.size ?? 20 })
  const view = shallowRef<SnakeView>(game.view())
  const running = ref(false)
  const stepsPerSecond = ref(options.stepsPerSecond ?? 10)
  const best = ref(0)
  let timer: ReturnType<typeof setTimeout> | null = null

  function tick() {
    game.step()
    view.value = game.view()
    best.value = Math.max(best.value, game.state.score)
    if (!game.state.alive) {
      running.value = false
      return
    }
    timer = setTimeout(tick, 1000 / stepsPerSecond.value)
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
    if (!game.state.alive) restart()
    running.value = true
    timer = setTimeout(tick, 1000 / stepsPerSecond.value)
  }

  function steer(direction: Direction) {
    if (!game.state.alive) restart()
    game.setDirection(direction)
    if (!running.value) start()
  }

  function onKey(e: KeyboardEvent) {
    const direction = KEY_DIRECTIONS[e.key.toLowerCase()]
    if (direction) {
      e.preventDefault()
      steer(direction)
    }
    else if (e.key === ' ') {
      e.preventDefault()
      if (running.value) pause()
      else start()
    }
  }

  let touchStart: { x: number, y: number } | null = null
  function onTouchStart(e: TouchEvent) {
    const t = e.touches[0]
    if (t) touchStart = { x: t.clientX, y: t.clientY }
  }
  function onTouchEnd(e: TouchEvent) {
    const t = e.changedTouches[0]
    if (!touchStart || !t) return
    const dx = t.clientX - touchStart.x
    const dy = t.clientY - touchStart.y
    touchStart = null
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
    steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'))
  }

  onMounted(() => window.addEventListener('keydown', onKey))
  onBeforeUnmount(() => {
    pause()
    window.removeEventListener('keydown', onKey)
  })

  return { view, running, best, stepsPerSecond, start, pause, restart, steer, onTouchStart, onTouchEnd }
}
