import type { Direction } from './useSnake'

/** Arrow keys and WASD → a direction. */
const KEYS: Record<string, Direction> = {
  arrowup: 'up',
  arrowright: 'right',
  arrowdown: 'down',
  arrowleft: 'left',
  w: 'up',
  d: 'right',
  s: 'down',
  a: 'left',
}

/**
 * Keyboard and swipe controls for a human player.
 * Calls `onDirection` when you press an arrow key (or WASD, or swipe), and `onPause` for the space bar.
 * Returns touch handlers to put on the board element.
 */
export function useKeyInput(onDirection: (direction: Direction) => void, onPause: () => void) {
  function onKeyDown(event: KeyboardEvent) {
    const direction = KEYS[event.key.toLowerCase()]
    if (direction) {
      event.preventDefault()
      onDirection(direction)
    }
    else if (event.key === ' ') {
      event.preventDefault()
      onPause()
    }
  }

  // A swipe is the direction your finger moved furthest in.
  let touchStart: { x: number, y: number } | null = null
  function onTouchStart(event: TouchEvent) {
    const touch = event.touches[0]
    if (touch) touchStart = { x: touch.clientX, y: touch.clientY }
  }
  function onTouchEnd(event: TouchEvent) {
    const touch = event.changedTouches[0]
    if (!touchStart || !touch) return
    const dx = touch.clientX - touchStart.x
    const dy = touch.clientY - touchStart.y
    touchStart = null
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return // too short: a tap, not a swipe
    if (Math.abs(dx) > Math.abs(dy)) onDirection(dx > 0 ? 'right' : 'left')
    else onDirection(dy > 0 ? 'down' : 'up')
  }

  onMounted(() => window.addEventListener('keydown', onKeyDown))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))

  return { onTouchStart, onTouchEnd }
}
