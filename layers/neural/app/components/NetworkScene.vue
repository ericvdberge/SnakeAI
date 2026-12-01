<script setup lang="ts">
import type { NetworkSceneData, SceneFocus } from '../composables/useNetworkScene'

const props = defineProps<{
  /** Neurons per layer, input first. */
  sizes: number[] | null
  observationLabels: string[]
  actionLabels: string[]
  data: NetworkSceneData | null
  qValues?: number[]
  flyThrough?: boolean
  stream?: boolean
  /** Frame the network in the middle instead of leaving room for a HUD on the left. */
  centered?: boolean
  /** Focus on part of the network (guided tour); the rest fades out. */
  focus?: SceneFocus | null
  /** Blur and darken everything outside the focused part. */
  spotlight?: boolean
}>()

const container = ref<HTMLDivElement>()
const inputLabels = ref<HTMLDivElement[]>([])
const outputLabels = ref<HTMLDivElement[]>([])
const spot = ref<HTMLDivElement>()
/** The spotlight hole, eased so it glides from one part of the network to the next. */
const hole = { x: 0, y: 0, r: 0 }

const flyThrough = computed(() => props.flyThrough ?? false)
const stream = computed(() => props.stream ?? true)

function placeLabels() {
  if (!props.sizes) return
  const last = props.sizes.length - 1
  const place = (els: HTMLDivElement[], layer: number) => {
    els.forEach((el, i) => {
      const p = scene.project(layer, i)
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`
      el.style.opacity = p.visible && !flyThrough.value ? '1' : '0'
    })
  }
  place(inputLabels.value, 0)
  place(outputLabels.value, last)
  moveSpotlight()
}

function moveSpotlight() {
  if (!spot.value || !container.value) return
  const goal = scene.projectFocus()
  const w = container.value.clientWidth
  const h = container.value.clientHeight
  // nothing focused: close the hole in the middle, so everything is blurred (or the spotlight is off)
  const target = goal ?? { x: w / 2, y: h / 2, r: 0 }
  hole.x += (target.x - hole.x) * 0.12
  hole.y += (target.y - hole.y) * 0.12
  hole.r += (target.r - hole.r) * 0.12
  spot.value.style.setProperty('--sx', `${hole.x.toFixed(1)}px`)
  spot.value.style.setProperty('--sy', `${hole.y.toFixed(1)}px`)
  spot.value.style.setProperty('--sr', `${Math.max(0, hole.r).toFixed(1)}px`)
}

const scene = useNetworkScene(container, { flyThrough, stream, onFrame: placeLabels, centered: props.centered })

watch(() => props.sizes?.join(), () => {
  if (props.sizes) scene.setTopology(props.sizes)
}, { immediate: true })

watch(() => props.data, (data) => {
  if (data) scene.update(data)
})

watch(() => props.focus, focus => scene.setFocus(focus ?? null), { immediate: true })

const inputActive = computed(() => Array.from(props.data?.activations[0] ?? []).map(v => v > 0.5))
</script>

<template>
  <div class="network-scene">
    <div ref="container" class="canvas-host" />
    <div v-if="spotlight" ref="spot" class="spotlight" :class="{ on: !!focus }" aria-hidden="true" />
    <div class="labels" aria-hidden="true">
      <div
        v-for="(label, i) in observationLabels"
        :key="`in-${i}`"
        ref="inputLabels"
        class="label input"
        :class="{ active: inputActive[i] }"
      >
        <span>{{ label }}</span>
      </div>
      <div
        v-for="(label, i) in actionLabels"
        :key="`out-${i}`"
        ref="outputLabels"
        class="label output"
        :class="{ active: data?.action === i }"
      >
        <span>{{ label }}<em v-if="qValues?.[i] !== undefined">{{ qValues[i]!.toFixed(2) }}</em></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.network-scene {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.canvas-host {
  position: absolute;
  inset: 0;
}
/* Blurs and darkens everything except a soft circle around the focused part. */
.spotlight {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  backdrop-filter: blur(6px) brightness(0.45) saturate(0.6);
  -webkit-backdrop-filter: blur(6px) brightness(0.45) saturate(0.6);
  -webkit-mask-image: radial-gradient(circle at var(--sx, 50%) var(--sy, 50%), transparent calc(var(--sr, 0px) * 0.75), black calc(var(--sr, 0px) + 60px));
  mask-image: radial-gradient(circle at var(--sx, 50%) var(--sy, 50%), transparent calc(var(--sr, 0px) * 0.75), black calc(var(--sr, 0px) + 60px));
  opacity: 0;
  transition: opacity 0.5s;
}
.spotlight.on {
  opacity: 1;
}
.labels {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.label {
  position: absolute;
  left: 0;
  top: 0;
  transition: opacity 0.3s;
  will-change: transform;
}
.label span {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  font-family: var(--mono, monospace);
  font-size: 11px;
  white-space: nowrap;
  padding: 2px 7px;
  border-radius: 6px;
  color: rgba(200, 215, 255, 0.55);
  background: rgba(5, 8, 20, 0.55);
  border: 1px solid rgba(120, 160, 255, 0.12);
  transition: color 0.2s, border-color 0.2s, box-shadow 0.2s;
}
.label.input span {
  transform: translate(calc(-100% - 14px), -50%);
}
.label.output span {
  transform: translate(14px, -50%);
}
.label.input.active span {
  color: #7dffc0;
  border-color: rgba(125, 255, 192, 0.5);
  box-shadow: 0 0 12px rgba(125, 255, 192, 0.35);
}
.label.output.active span {
  color: #ffd36b;
  border-color: rgba(255, 211, 107, 0.6);
  box-shadow: 0 0 14px rgba(255, 211, 107, 0.4);
}
.label em {
  font-style: normal;
  opacity: 0.75;
}
@media (max-width: 640px) {
  .label span {
    font-size: 9px;
    padding: 1px 4px;
  }
}
</style>
