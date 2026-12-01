<script setup lang="ts">
/** A small function plot in SVG: curves, points, line segments, axes and a grid. */
interface PlotCurve {
  fn: (x: number) => number
  color: string
  label?: string
  dashed?: boolean
}
interface PlotPoint {
  x: number
  y: number
  color: string
  label?: string
  r?: number
}
interface PlotSegment {
  x1: number
  y1: number
  x2: number
  y2: number
  color: string
  dashed?: boolean
}

const props = withDefaults(defineProps<{
  xMin: number
  xMax: number
  yMin: number
  yMax: number
  curves?: PlotCurve[]
  points?: PlotPoint[]
  segments?: PlotSegment[]
  xLabel?: string
  yLabel?: string
  height?: number
}>(), { curves: () => [], points: () => [], segments: () => [], height: 220 })

const W = 560
const H = computed(() => props.height)
const pad = { l: 36, r: 12, t: 10, b: 24 }
const sx = (x: number) => pad.l + ((x - props.xMin) / (props.xMax - props.xMin)) * (W - pad.l - pad.r)
const sy = (y: number) => pad.t + (1 - (y - props.yMin) / (props.yMax - props.yMin)) * (H.value - pad.t - pad.b)

/** Sample a curve into an SVG path, breaking it where it leaves the plot. */
function path(fn: (x: number) => number): string {
  let d = ''
  let drawing = false
  for (let i = 0; i <= 240; i++) {
    const x = props.xMin + ((props.xMax - props.xMin) * i) / 240
    const y = fn(x)
    const inside = Number.isFinite(y) && y >= props.yMin - (props.yMax - props.yMin) && y <= props.yMax + (props.yMax - props.yMin)
    if (!inside) {
      drawing = false
      continue
    }
    const cy = Math.min(Math.max(y, props.yMin - 1e3), props.yMax + 1e3)
    d += `${drawing ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(cy).toFixed(1)}`
    drawing = true
  }
  return d
}

/** Nice round tick values. */
function ticks(min: number, max: number, count = 5): number[] {
  const raw = (max - min) / count
  const step = [1, 2, 2.5, 5, 10].map(m => m * 10 ** Math.floor(Math.log10(raw))).find(s => s >= raw) ?? raw
  const out: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6)
  return out
}
const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : String(v))
</script>

<template>
  <svg class="plot" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="yLabel ? `${yLabel} against ${xLabel}` : 'plot'">
    <defs>
      <clipPath :id="`clip-${$.uid}`">
        <rect :x="pad.l" :y="pad.t" :width="W - pad.l - pad.r" :height="H - pad.t - pad.b" />
      </clipPath>
    </defs>
    <g class="grid">
      <line v-for="t in ticks(xMin, xMax)" :key="`x${t}`" :x1="sx(t)" :x2="sx(t)" :y1="pad.t" :y2="H - pad.b" />
      <line v-for="t in ticks(yMin, yMax, 4)" :key="`y${t}`" :x1="pad.l" :x2="W - pad.r" :y1="sy(t)" :y2="sy(t)" />
    </g>
    <g class="axes">
      <line v-if="yMin <= 0 && yMax >= 0" :x1="pad.l" :x2="W - pad.r" :y1="sy(0)" :y2="sy(0)" />
      <line v-if="xMin <= 0 && xMax >= 0" :x1="sx(0)" :x2="sx(0)" :y1="pad.t" :y2="H - pad.b" />
    </g>
    <g class="labels">
      <text v-for="t in ticks(xMin, xMax)" :key="`tx${t}`" :x="sx(t)" :y="H - 8" text-anchor="middle">{{ fmt(t) }}</text>
      <text v-for="t in ticks(yMin, yMax, 4)" :key="`ty${t}`" :x="pad.l - 6" :y="sy(t) + 3" text-anchor="end">{{ fmt(t) }}</text>
      <text v-if="xLabel" :x="W - pad.r" :y="H - pad.b - 6" text-anchor="end" class="axis-label">{{ xLabel }}</text>
      <text v-if="yLabel" :x="pad.l + 6" :y="pad.t + 12" class="axis-label">{{ yLabel }}</text>
    </g>
    <g :clip-path="`url(#clip-${$.uid})`">
      <path
        v-for="(c, i) in curves"
        :key="`c${i}`"
        :d="path(c.fn)"
        :stroke="c.color"
        :stroke-dasharray="c.dashed ? '6 5' : undefined"
        class="curve"
      />
      <line
        v-for="(s, i) in segments"
        :key="`s${i}`"
        :x1="sx(s.x1)"
        :y1="sy(s.y1)"
        :x2="sx(s.x2)"
        :y2="sy(s.y2)"
        :stroke="s.color"
        :stroke-dasharray="s.dashed ? '4 4' : undefined"
        class="segment"
      />
      <g v-for="(p, i) in points" :key="`p${i}`">
        <circle :cx="sx(p.x)" :cy="sy(p.y)" :r="p.r ?? 6" :fill="p.color" class="point" />
        <text v-if="p.label" :x="sx(p.x) + 9" :y="sy(p.y) - 8" class="point-label" :fill="p.color">{{ p.label }}</text>
      </g>
    </g>
    <g class="legend">
      <g v-for="(c, i) in curves.filter(c => c.label)" :key="`l${i}`" :transform="`translate(${W - pad.r - 130}, ${pad.t + 14 + i * 16})`">
        <line x1="0" x2="18" y1="-4" y2="-4" :stroke="c.color" :stroke-dasharray="c.dashed ? '4 3' : undefined" stroke-width="2.5" />
        <text x="24" y="0">{{ c.label }}</text>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.plot {
  display: block;
  width: 100%;
  height: auto;
}
.grid line {
  stroke: rgba(120, 160, 255, 0.08);
}
.axes line {
  stroke: rgba(200, 215, 255, 0.35);
}
.labels text,
.legend text {
  fill: rgba(160, 175, 220, 0.7);
  font-family: var(--mono);
  font-size: 10px;
}
.axis-label {
  fill: rgba(200, 215, 255, 0.8) !important;
  font-size: 11px !important;
}
.curve {
  fill: none;
  stroke-width: 2.5;
  filter: drop-shadow(0 0 4px currentColor);
}
.segment {
  stroke-width: 1.8;
}
.point {
  stroke: #03050c;
  stroke-width: 2;
  filter: drop-shadow(0 0 6px rgba(255, 255, 255, 0.5));
  transition: cx 0.15s, cy 0.15s;
}
.point-label {
  font-family: var(--mono);
  font-size: 11px;
}
</style>
