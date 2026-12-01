<script setup lang="ts">
import type { SnakeView } from '../composables/useSnakeGame'
import { useSensors } from '../composables/useSensors'

const props = withDefaults(defineProps<{
  view: SnakeView | null
  /** Show the cell grid. */
  grid?: boolean
  /** Draw what the sensors see: the 3 cells around the head (red = danger) and a line to the apple. */
  sensors?: boolean
}>(), { grid: true, sensors: false })

const sensorReader = useSensors()

/** The danger sensors: the three cells the snake can move into, red when moving there would kill it. */
function drawSensors(c: CanvasRenderingContext2D, view: SnakeView, cell: number) {
  const head = view.snake[0]
  if (!head || !view.alive) return
  const values = sensorReader.read(view)
  const cells = sensorReader.cellsAround(view)
  const around = [
    { point: cells.ahead, danger: values[0] === 1, label: 'A' },
    { point: cells.right, danger: values[1] === 1, label: 'R' },
    { point: cells.left, danger: values[2] === 1, label: 'L' },
  ]
  c.save()
  // line from the head to the apple (the food sensors only know its direction)
  c.strokeStyle = 'rgba(255, 95, 245, 0.45)'
  c.setLineDash([4, 5])
  c.lineWidth = 1.5
  c.beginPath()
  c.moveTo((head.x + 0.5) * cell, (head.y + 0.5) * cell)
  c.lineTo((view.food.x + 0.5) * cell, (view.food.y + 0.5) * cell)
  c.stroke()
  c.setLineDash([])
  c.font = `600 ${Math.max(9, cell * 0.38)}px "JetBrains Mono", monospace`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (const { point, danger, label } of around) {
    const x = point.x * cell
    const y = point.y * cell
    const outside = point.x < 0 || point.y < 0 || point.x >= view.width || point.y >= view.height
    if (outside) {
      // A wall: the cell is off the board, so draw a red line on the edge of the head's cell that faces it.
      const dx = point.x - head.x
      const dy = point.y - head.y
      // (moved 2px inwards, so the line isn't cut off by the edge of the canvas)
      const edgeX = (head.x + (dx > 0 ? 1 : 0)) * cell - Math.sign(dx) * 2
      const edgeY = (head.y + (dy > 0 ? 1 : 0)) * cell - Math.sign(dy) * 2
      c.strokeStyle = 'rgba(255, 80, 120, 0.95)'
      c.shadowColor = '#ff3c64'
      c.shadowBlur = 10
      c.lineWidth = 4
      c.beginPath()
      c.moveTo(edgeX, edgeY)
      c.lineTo(edgeX + (dx === 0 ? cell : 0), edgeY + (dy === 0 ? cell : 0))
      c.stroke()
      c.shadowBlur = 0
      continue
    }
    c.fillStyle = danger ? 'rgba(255, 60, 100, 0.35)' : 'rgba(61, 255, 197, 0.08)'
    c.strokeStyle = danger ? 'rgba(255, 80, 120, 0.95)' : 'rgba(61, 255, 197, 0.55)'
    c.lineWidth = 1.5
    c.fillRect(x + 1, y + 1, cell - 2, cell - 2)
    c.strokeRect(x + 1, y + 1, cell - 2, cell - 2)
    c.fillStyle = danger ? '#ffb3c4' : 'rgba(61, 255, 197, 0.8)'
    c.fillText(label, x + cell / 2, y + cell / 2)
  }
  c.restore()
}

const wrapper = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
let ctx: CanvasRenderingContext2D | null = null
let frame = 0
let size = 0
let lastAlive = true
let deathFlash = 0

function resize() {
  if (!wrapper.value || !canvas.value) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  size = wrapper.value.clientWidth
  canvas.value.width = size * dpr
  canvas.value.height = size * dpr
  canvas.value.style.height = `${size}px`
  ctx = canvas.value.getContext('2d')
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function draw(time: number) {
  frame = requestAnimationFrame(draw)
  const view = props.view
  if (!ctx || !view || size === 0) return

  if (lastAlive && !view.alive) deathFlash = 1
  lastAlive = view.alive
  deathFlash *= 0.92

  const cell = size / view.width
  const c = ctx
  c.clearRect(0, 0, size, size)

  // backdrop
  const bg = c.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.75)
  bg.addColorStop(0, '#0d1630')
  bg.addColorStop(1, '#05070f')
  c.fillStyle = bg
  c.fillRect(0, 0, size, size)

  if (props.grid) {
    c.fillStyle = 'rgba(120, 160, 255, 0.12)'
    for (let x = 0; x <= view.width; x++) {
      for (let y = 0; y <= view.height; y++) c.fillRect(x * cell - 1, y * cell - 1, 2, 2)
    }
  }

  if (props.sensors) drawSensors(c, view, cell)

  // food: pulsing orb
  const pulse = 0.5 + 0.5 * Math.sin(time / 180)
  const fx = (view.food.x + 0.5) * cell
  const fy = (view.food.y + 0.5) * cell
  c.save()
  c.shadowColor = '#ff3df2'
  c.shadowBlur = 12 + pulse * 18
  c.fillStyle = '#ff5ff5'
  c.beginPath()
  c.arc(fx, fy, cell * (0.28 + pulse * 0.08), 0, Math.PI * 2)
  c.fill()
  c.restore()

  // snake: head-to-tail gradient with glow
  const n = view.snake.length
  c.save()
  c.shadowColor = '#3dffc5'
  c.shadowBlur = 14
  for (let i = n - 1; i >= 0; i--) {
    const p = view.snake[i]!
    const t = n === 1 ? 0 : i / (n - 1)
    c.fillStyle = `hsl(${160 + t * 70}, 100%, ${62 - t * 22}%)`
    const inset = cell * (0.06 + t * 0.12)
    roundRect(c, p.x * cell + inset, p.y * cell + inset, cell - inset * 2, cell - inset * 2, cell * 0.3)
  }
  c.restore()

  // eyes on the head show the heading
  const head = view.snake[0]
  if (head) {
    const dir = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] }[view.direction]
    const [dx, dy] = dir as [number, number]
    const hx = (head.x + 0.5) * cell
    const hy = (head.y + 0.5) * cell
    c.fillStyle = '#05070f'
    for (const side of [-1, 1]) {
      const ex = hx + dx * cell * 0.18 + -dy * side * cell * 0.18
      const ey = hy + dy * cell * 0.18 + dx * side * cell * 0.18
      c.beginPath()
      c.arc(ex, ey, cell * 0.08, 0, Math.PI * 2)
      c.fill()
    }
  }

  if (deathFlash > 0.02) {
    c.fillStyle = `rgba(255, 40, 90, ${deathFlash * 0.35})`
    c.fillRect(0, 0, size, size)
  }
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2))
  c.fill()
}

let observer: ResizeObserver | null = null
onMounted(() => {
  resize()
  observer = new ResizeObserver(resize)
  if (wrapper.value) observer.observe(wrapper.value)
  frame = requestAnimationFrame(draw)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  observer?.disconnect()
})
</script>

<template>
  <div ref="wrapper" class="snake-board">
    <canvas ref="canvas" />
  </div>
</template>

<style scoped>
.snake-board {
  width: 100%;
  position: relative;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 0 0 1px rgba(120, 160, 255, 0.18), 0 0 40px rgba(61, 255, 197, 0.08);
}
canvas {
  display: block;
  width: 100%;
}
</style>
