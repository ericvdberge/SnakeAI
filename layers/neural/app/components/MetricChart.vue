<script setup lang="ts">
interface ChartSeries {
  label: string
  values: number[]
  color: string
  /** Fill the area under the line. */
  fill?: boolean
}

const props = withDefaults(defineProps<{
  title: string
  series: ChartSeries[]
  /** Formats the headline value (last value of the first series). */
  format?: (v: number) => string
  /** Fix the lower bound of the y axis (defaults to the data minimum, or 0 if all positive). */
  yMin?: number
  height?: number
}>(), {
  format: (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(2)),
  height: 150,
})

const wrapper = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
let frame = 0
let width = 0
let observer: ResizeObserver | null = null

const headline = computed(() => {
  const v = props.series[0]?.values
  return v && v.length ? props.format(v[v.length - 1]!) : '—'
})

/** Min/max-preserving downsample to at most `buckets` points (mean per bucket). */
function downsample(values: number[], buckets: number): number[] {
  if (values.length <= buckets) return values
  const out: number[] = []
  const size = values.length / buckets
  for (let b = 0; b < buckets; b++) {
    const start = Math.floor(b * size)
    const end = Math.max(start + 1, Math.floor((b + 1) * size))
    let sum = 0
    for (let i = start; i < end; i++) sum += values[i]!
    out.push(sum / (end - start))
  }
  return out
}

function resize() {
  if (!wrapper.value || !canvas.value) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  width = wrapper.value.clientWidth
  canvas.value.width = width * dpr
  canvas.value.height = props.height * dpr
  canvas.value.style.height = `${props.height}px`
  canvas.value.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function draw(time: number) {
  frame = requestAnimationFrame(draw)
  const c = canvas.value?.getContext('2d')
  if (!c || !width) return
  const h = props.height
  const pad = { l: 34, r: 10, t: 8, b: 16 }
  c.clearRect(0, 0, width, h)

  const sets = props.series.map(s => ({ ...s, points: downsample(s.values, Math.max(10, Math.floor((width - pad.l - pad.r) / 2))) }))
  const all = sets.flatMap(s => s.points)
  if (!all.length) {
    c.fillStyle = 'rgba(160, 175, 220, 0.4)'
    c.font = '12px "JetBrains Mono", monospace'
    c.fillText('waiting for episodes…', pad.l, h / 2)
    return
  }
  let min = props.yMin ?? Math.min(...all)
  let max = Math.max(...all)
  if (props.yMin === undefined && min > 0) min = 0
  if (max - min < 1e-9) max = min + 1
  const x = (i: number, n: number) => pad.l + (n <= 1 ? 0 : (i / (n - 1)) * (width - pad.l - pad.r))
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (h - pad.t - pad.b)

  // grid + axis labels
  c.strokeStyle = 'rgba(120, 160, 255, 0.08)'
  c.fillStyle = 'rgba(160, 175, 220, 0.45)'
  c.font = '10px "JetBrains Mono", monospace'
  c.lineWidth = 1
  for (let g = 0; g <= 3; g++) {
    const v = min + ((max - min) * g) / 3
    const gy = y(v)
    c.beginPath()
    c.moveTo(pad.l, gy)
    c.lineTo(width - pad.r, gy)
    c.stroke()
    c.fillText(Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(Math.abs(v) >= 10 ? 1 : 2), 0, gy + 3)
  }

  for (const s of sets) {
    const n = s.points.length
    if (s.fill) {
      const grad = c.createLinearGradient(0, pad.t, 0, h - pad.b)
      grad.addColorStop(0, `${s.color}55`)
      grad.addColorStop(1, `${s.color}00`)
      c.fillStyle = grad
      c.beginPath()
      c.moveTo(x(0, n), y(min))
      s.points.forEach((v, i) => c.lineTo(x(i, n), y(v)))
      c.lineTo(x(n - 1, n), y(min))
      c.closePath()
      c.fill()
    }
    c.save()
    c.strokeStyle = s.color
    c.lineWidth = s.fill ? 1.2 : 2
    c.shadowColor = s.color
    c.shadowBlur = 10
    c.beginPath()
    s.points.forEach((v, i) => (i ? c.lineTo(x(i, n), y(v)) : c.moveTo(x(i, n), y(v))))
    c.stroke()
    c.restore()
  }

  // pulsing head on the last series
  const lead = sets[sets.length - 1]!
  const n = lead.points.length
  const pulse = 0.5 + 0.5 * Math.sin(time / 220)
  c.save()
  c.fillStyle = lead.color
  c.shadowColor = lead.color
  c.shadowBlur = 8 + pulse * 14
  c.beginPath()
  c.arc(x(n - 1, n), y(lead.points[n - 1]!), 2.5 + pulse * 1.5, 0, Math.PI * 2)
  c.fill()
  c.restore()
}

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
  <div class="metric-chart">
    <header>
      <span class="title">{{ title }}</span>
      <span class="legend">
        <i v-for="s in series" :key="s.label" :style="{ '--c': s.color }">{{ s.label }}</i>
      </span>
      <strong>{{ headline }}</strong>
    </header>
    <div ref="wrapper">
      <canvas ref="canvas" />
    </div>
  </div>
</template>

<style scoped>
.metric-chart header {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 6px;
}
.title {
  font-size: 13px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-dim, #8b95b8);
}
.legend {
  display: flex;
  gap: 10px;
  flex: 1;
  font-size: 11px;
  color: var(--text-dim, #8b95b8);
}
.legend i {
  font-style: normal;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.legend i::before {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--c);
  box-shadow: 0 0 6px var(--c);
}
strong {
  font-family: var(--mono, monospace);
  font-size: 18px;
}
canvas {
  display: block;
  width: 100%;
}
</style>
