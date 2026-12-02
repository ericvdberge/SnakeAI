<script setup lang="ts">
/**
 * One heatmap per weight matrix (rows = neurons, columns = inputs): cyan positive, magenta negative.
 * Cells that just changed glow gold and fade out; a histogram below shows the weight distribution.
 */
const props = defineProps<{
  weights: Float32Array[]
  layerSizes: number[]
}>()

const canvases = ref<HTMLCanvasElement[]>([])
const histograms = ref<HTMLCanvasElement[]>([])
let previous: Float32Array[] = []
let glow: Float32Array[] = []
let bins: Float32Array[] = []
let frame = 0
let lastTime = 0
const BIN_COUNT = 32

const matrices = computed(() => props.layerSizes.slice(1).map((out, l) => ({ out, in: props.layerSizes[l]! })))

watch(() => props.weights, (weights) => {
  weights.forEach((w, l) => {
    if (!glow[l] || glow[l]!.length !== w.length) glow[l] = new Float32Array(w.length)
    const prev = previous[l]
    if (prev && prev.length === w.length) {
      let max = 1e-9
      for (let i = 0; i < w.length; i++) max = Math.max(max, Math.abs(w[i]! - prev[i]!))
      for (let i = 0; i < w.length; i++) glow[l]![i] = Math.max(glow[l]![i]!, (Math.abs(w[i]! - prev[i]!) / max) ** 3)
    }
  })
  previous = weights.map(w => w.slice())
})

function draw(time: number) {
  frame = requestAnimationFrame(draw)
  const dt = Math.min((time - lastTime) / 1000, 0.1)
  lastTime = time
  const decay = Math.exp(-dt * 2.5)

  props.weights.forEach((w, l) => {
    const m = matrices.value[l]
    const canvas = canvases.value[l]
    if (!m || !canvas || w.length !== m.out * m.in) return
    if (canvas.width !== m.in || canvas.height !== m.out) {
      canvas.width = m.in
      canvas.height = m.out
    }
    const c = canvas.getContext('2d')
    if (!c) return
    let max = 1e-6
    for (const v of w) max = Math.max(max, Math.abs(v))
    const img = c.createImageData(m.in, m.out)
    const g = glow[l]
    for (let i = 0; i < w.length; i++) {
      const v = w[i]! / max
      const a = Math.abs(v) ** 0.7
      const f = g ? g[i]! : 0
      if (g) g[i] = f * decay
      const base = v >= 0 ? [20, 170, 255] : [255, 40, 170]
      img.data[i * 4] = Math.min(255, base[0]! * a + 255 * f)
      img.data[i * 4 + 1] = Math.min(255, base[1]! * a + 215 * f)
      img.data[i * 4 + 2] = Math.min(255, base[2]! * a + 110 * f)
      img.data[i * 4 + 3] = 255
    }
    c.putImageData(img, 0, 0)

    // Histogram of the weights, eased so bars glide
    const hist = histograms.value[l]
    if (!hist) return
    if (!bins[l]) bins[l] = new Float32Array(BIN_COUNT)
    const counts = new Float32Array(BIN_COUNT)
    for (const v of w) counts[Math.min(BIN_COUNT - 1, Math.floor(((v / max + 1) / 2) * BIN_COUNT))]! += 1
    const peak = Math.max(...counts, 1)
    const hb = bins[l]!
    for (let b = 0; b < BIN_COUNT; b++) hb[b]! += (counts[b]! / peak - hb[b]!) * (1 - Math.exp(-dt * 6))
    const hc = hist.getContext('2d')
    if (!hc) return
    const W = hist.width
    const H = hist.height
    hc.clearRect(0, 0, W, H)
    const bw = W / BIN_COUNT
    for (let b = 0; b < BIN_COUNT; b++) {
      const t = b / (BIN_COUNT - 1)
      hc.fillStyle = t < 0.5 ? `rgba(255, 40, 170, ${0.35 + (0.5 - t)})` : `rgba(20, 170, 255, ${0.35 + (t - 0.5)})`
      const bh = hb[b]! * (H - 2)
      hc.fillRect(b * bw + 1, H - bh, bw - 2, bh)
    }
  })
}

onMounted(() => (frame = requestAnimationFrame(draw)))
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <div class="weight-heatmap">
    <figure v-for="(m, l) in matrices" :key="l">
      <figcaption>Layer {{ l + 1 }} <span>{{ m.in }} → {{ m.out }}</span></figcaption>
      <canvas ref="canvases" class="matrix" :style="{ aspectRatio: `${m.in} / ${m.out}` }" />
      <canvas ref="histograms" class="histogram" width="160" height="34" />
    </figure>
  </div>
</template>

<style scoped>
.weight-heatmap {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 14px;
  align-items: end;
}
figure {
  margin: 0;
  display: grid;
  gap: 6px;
}
figcaption {
  font-size: 12px;
  color: var(--text-dim, #8b95b8);
}
figcaption span {
  font-family: var(--mono, monospace);
  margin-left: 4px;
  opacity: 0.8;
}
.matrix {
  width: 100%;
  max-height: 180px;
  object-fit: contain;
  image-rendering: pixelated;
  border-radius: 6px;
  box-shadow: 0 0 0 1px rgba(120, 160, 255, 0.15), 0 0 24px rgba(20, 170, 255, 0.08);
}
.histogram {
  width: 100%;
  height: 34px;
}
</style>
