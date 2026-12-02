<script setup lang="ts">
import type { NetworkSceneData } from '../../layers/neural/app/composables/useNetworkScene'

useHead({ title: 'Training dashboard · SnakeAI' })

const training = useSnakeTraining()
const { frame, episodes, history, running, learning, stepsPerTick } = training

const SPEEDS = [
  { label: 'Watch', value: 0.2 },
  { label: 'Fast', value: 2 },
  { label: 'Hyper', value: 25 },
  { label: 'Max', value: Infinity },
]
const BOARDS = [10, 15, 20]

const flyThrough = ref(false)
const stream = ref(true)

// ---- Network builder: edit the hidden layers, then start a new experiment ----
const hiddenLayers = ref([24, 16])
const learningRate = ref(0.03)
const board = ref(15)

function resizeLayer(index: number, delta: number) {
  hiddenLayers.value[index] = Math.min(128, Math.max(2, hiddenLayers.value[index]! + delta))
}
function newExperiment() {
  goLive()
  training.reset({ hiddenLayers: [...hiddenLayers.value], learningRate: learningRate.value, env: { width: board.value, height: board.value } })
}

// ---- Training replay: scrub through weight snapshots taken during training ----
const replayIndex = ref<number | null>(null)
const replayPlaying = ref(false)
let replayTimer: ReturnType<typeof setInterval> | null = null
const snapshot = computed(() => (replayIndex.value === null ? null : history.value[replayIndex.value] ?? null))

function stopReplay() {
  replayPlaying.value = false
  if (replayTimer) clearInterval(replayTimer)
  replayTimer = null
}
function goLive() {
  stopReplay()
  replayIndex.value = null
}
function playReplay() {
  if (history.value.length < 2) return
  training.pause()
  stopReplay()
  replayPlaying.value = true
  if (replayIndex.value === null || replayIndex.value >= history.value.length - 1) replayIndex.value = 0
  replayTimer = setInterval(() => {
    if (replayIndex.value === null || replayIndex.value >= history.value.length - 1) return stopReplay()
    replayIndex.value++
  }, 140)
}
function onScrub(e: Event) {
  stopReplay()
  replayIndex.value = Number((e.target as HTMLInputElement).value)
}
onBeforeUnmount(stopReplay)

const sceneData = computed<NetworkSceneData | null>(() => {
  const s = snapshot.value
  if (s) {
    const out = Array.from(s.activations.at(-1) ?? [])
    return { weights: s.weights, activations: s.activations, action: out.indexOf(Math.max(...out)) }
  }
  const f = frame.value
  return f ? { weights: f.weights, activations: f.activations, action: f.action } : null
})

function toggleTraining() {
  goLive()
  training.toggle()
}

// ---- Stats ----
const lastEpisode = computed(() => episodes.value.at(-1))
const fmt = (v: number | null | undefined, digits = 0) => (v == null || !Number.isFinite(v) ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits }))
const compact = (v: number | undefined) => (v === undefined ? '—' : Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(v))

const phase = computed(() => {
  const f = frame.value
  if (!f) return 'Booting worker…'
  if (!learning.value) return 'Demo · greedy play, no learning'
  if (f.updates === 0) return 'Warm-up · collecting experience'
  if (f.epsilon > 0.3) return 'Exploring · mostly random moves'
  if (f.epsilon > 0.05) return 'Learning · exploiting more each episode'
  return 'Exploiting · fine-tuning its policy'
})

const scoreSeries = computed(() => [
  { label: 'score', values: episodes.value.map(e => e.score), color: '#19a8ff', fill: true },
  { label: 'avg 100', values: episodes.value.map(e => e.avgScore), color: '#3dffc5' },
])
const lossSeries = computed(() => [
  { label: 'huber loss', values: episodes.value.flatMap(e => (e.loss === null ? [] : [e.loss])), color: '#ff3df2', fill: true },
])
const explorationSeries = computed(() => [{ label: 'ε', values: episodes.value.map(e => e.epsilon), color: '#ffd36b', fill: true }])
const stepsSeries = computed(() => [{ label: 'steps / episode', values: episodes.value.map(e => e.steps), color: '#7c8cff', fill: true }])

const decision = computed(() => {
  const f = frame.value
  if (!f || !f.qValues.length) return []
  const min = Math.min(...f.qValues)
  const max = Math.max(...f.qValues)
  return f.qValues.map((q, i) => ({ label: f.actionLabels[i] ?? `a${i}`, q, share: max - min < 1e-9 ? 0.5 : (q - min) / (max - min), chosen: i === f.action }))
})

const replayLabel = computed(() => (snapshot.value ? `Episode ${fmt(snapshot.value.episode)} · avg score ${fmt(snapshot.value.avgScore, 1)}` : null))
</script>

<template>
  <div class="dashboard">
    <!-- 3D stage -->
    <section class="stage">
      <ClientOnly>
        <NetworkScene
          :sizes="frame?.sizes ?? null"
          :observation-labels="frame?.observationLabels ?? []"
          :action-labels="frame?.actionLabels ?? []"
          :data="sceneData"
          :q-values="snapshot ? undefined : frame?.qValues"
          :fly-through="flyThrough"
          :stream="stream"
        />
      </ClientOnly>

      <div class="hud top-left">
        <p class="eyebrow">
          <span class="dot" :class="{ live: running }" />
          {{ running ? 'Training live' : replayIndex !== null ? 'Replaying training' : 'Paused' }}
        </p>
        <h1>Neural Observatory</h1>
        <p class="phase">{{ replayLabel ?? phase }}</p>
        <dl class="hud-stats">
          <div><dt>Episode</dt><dd>{{ fmt(frame?.episode) }}</dd></div>
          <div><dt>Steps</dt><dd>{{ compact(frame?.steps) }}</dd></div>
          <div><dt>Best</dt><dd>{{ fmt(lastEpisode?.best) }}</dd></div>
          <div><dt>Avg 100</dt><dd>{{ fmt(lastEpisode?.avgScore, 1) }}</dd></div>
          <div><dt>ε explore</dt><dd>{{ fmt(frame?.epsilon, 3) }}</dd></div>
          <div><dt>Updates</dt><dd>{{ compact(frame?.updates) }}</dd></div>
        </dl>
      </div>

      <div class="hud top-right">
        <button type="button" class="btn" :class="{ active: flyThrough }" @click="flyThrough = !flyThrough">
          {{ flyThrough ? 'Orbit view' : 'Fly through layers' }}
        </button>
        <button type="button" class="btn" :class="{ active: stream }" @click="stream = !stream">
          Signal stream
        </button>
      </div>

      <div class="hud legend">
        <span><i style="--c: #19a8ff" />positive weight</span>
        <span><i style="--c: #ff2aa0" />negative weight</span>
        <span><i style="--c: #ffd36b" />weight just updated / chosen move</span>
      </div>

      <div class="dock">
        <button type="button" class="btn primary big" @click="toggleTraining">
          {{ running ? 'Pause' : (frame?.steps ?? 0) > 0 ? 'Resume training' : 'Start training' }}
        </button>
        <div class="chips" role="group" aria-label="Simulation speed">
          <button
            v-for="s in SPEEDS"
            :key="s.label"
            type="button"
            class="btn"
            :class="{ active: stepsPerTick === s.value }"
            @click="training.setSpeed(s.value)"
          >
            {{ s.label }}
          </button>
        </div>
        <div class="chips" role="group" aria-label="Mode">
          <button type="button" class="btn" :class="{ active: learning }" @click="training.setLearning(true)">Train</button>
          <button type="button" class="btn" :class="{ active: !learning }" @click="training.setLearning(false)">Demo</button>
        </div>
      </div>
    </section>

    <!-- Training replay timeline -->
    <section class="panel timeline">
      <div class="timeline-head">
        <h2 class="panel-title">Training replay</h2>
        <span class="hint">{{ history.length }} weight snapshots · scrub to watch the network evolve</span>
        <div class="timeline-actions">
          <button type="button" class="btn" :disabled="history.length < 2" @click="replayPlaying ? stopReplay() : playReplay()">
            {{ replayPlaying ? 'Stop replay' : 'Play replay' }}
          </button>
          <button type="button" class="btn" :class="{ active: replayIndex === null }" @click="goLive">Live</button>
        </div>
      </div>
      <input
        type="range"
        class="scrubber"
        min="0"
        :max="Math.max(0, history.length - 1)"
        :value="replayIndex ?? Math.max(0, history.length - 1)"
        :disabled="history.length < 2"
        aria-label="Training snapshot"
        @input="onScrub"
      >
      <div class="sparkline">
        <span
          v-for="(s, i) in history"
          :key="i"
          :class="{ current: replayIndex === i }"
          :style="{ height: `${8 + 92 * (s.avgScore / Math.max(1, ...history.map(h => h.avgScore)))}%` }"
        />
      </div>
    </section>

    <div class="grid">
      <!-- Live agent -->
      <section class="panel agent">
        <h2 class="panel-title">Agent's current game</h2>
        <SnakeBoard :view="frame?.view ?? null" />
        <div class="agent-stats">
          <div><span>Score</span><strong>{{ frame?.view.score ?? 0 }}</strong></div>
          <div><span>Length</span><strong>{{ frame?.view.snake.length ?? 0 }}</strong></div>
          <div><span>Move</span><strong :class="{ random: frame?.explored }">{{ frame?.explored ? 'random' : 'policy' }}</strong></div>
        </div>
        <div class="decision">
          <div v-for="d in decision" :key="d.label" class="q" :class="{ chosen: d.chosen }">
            <span>{{ d.label }}</span>
            <div class="bar"><i :style="{ width: `${6 + d.share * 94}%` }" /></div>
            <em>{{ d.q.toFixed(2) }}</em>
          </div>
        </div>
      </section>

      <!-- Charts -->
      <section class="panel charts">
        <h2 class="panel-title">How it learned</h2>
        <MetricChart title="Score" :series="scoreSeries" :format="(v: number) => v.toFixed(0)" :y-min="0" />
        <MetricChart title="Loss" :series="lossSeries" :height="110" />
        <div class="chart-pair">
          <MetricChart title="Exploration" :series="explorationSeries" :height="100" :y-min="0" :format="(v: number) => v.toFixed(3)" />
          <MetricChart title="Survival" :series="stepsSeries" :height="100" :y-min="0" :format="(v: number) => v.toFixed(0)" />
        </div>
      </section>

      <!-- Network builder -->
      <section class="panel setup">
        <h2 class="panel-title">Network builder</h2>
        <div class="builder">
          <div class="layer fixed"><span>Input</span><strong>{{ frame?.observationLabels.length ?? 11 }}</strong></div>
          <div v-for="(size, i) in hiddenLayers" :key="i" class="layer">
            <span>Hidden {{ i + 1 }} · relu</span>
            <div class="stepper">
              <button type="button" class="btn" :aria-label="`Shrink layer ${i + 1}`" @click="resizeLayer(i, -4)">−</button>
              <strong>{{ size }}</strong>
              <button type="button" class="btn" :aria-label="`Grow layer ${i + 1}`" @click="resizeLayer(i, 4)">+</button>
              <button type="button" class="btn remove" :disabled="hiddenLayers.length === 1" :aria-label="`Remove layer ${i + 1}`" @click="hiddenLayers.splice(i, 1)">×</button>
            </div>
          </div>
          <button type="button" class="btn add" :disabled="hiddenLayers.length >= 4" @click="hiddenLayers.push(16)">+ Add layer</button>
          <div class="layer fixed"><span>Output · linear</span><strong>{{ frame?.actionLabels.length ?? 3 }}</strong></div>
        </div>
        <label>Learning rate</label>
        <div class="chips">
          <button v-for="lr in [0.01, 0.03, 0.1]" :key="lr" type="button" class="btn" :class="{ active: learningRate === lr }" @click="learningRate = lr">
            {{ lr }}
          </button>
        </div>
        <label>Board</label>
        <div class="chips">
          <button v-for="b in BOARDS" :key="b" type="button" class="btn" :class="{ active: board === b }" @click="board = b">
            {{ b }}×{{ b }}
          </button>
        </div>
        <button type="button" class="btn primary" @click="newExperiment">Build &amp; start over</button>
        <dl v-if="frame" class="config">
          <div><dt>Running network</dt><dd>{{ frame.sizes.join(' → ') }}</dd></div>
          <div><dt>Algorithm</dt><dd>Double DQN · gradient descent</dd></div>
          <div><dt>Replay memory</dt><dd>{{ compact(frame.memorySize) }}</dd></div>
        </dl>
      </section>

      <!-- Weights -->
      <section class="panel weights">
        <h2 class="panel-title">Weight matrices</h2>
        <p class="hint">Each pixel is one connection. Gold = changed by the last gradient steps.</p>
        <WeightHeatmap v-if="frame && sceneData" :weights="sceneData.weights" :layer-sizes="frame.sizes" />
      </section>
    </div>
  </div>
</template>

<style scoped>
.dashboard {
  max-width: 1440px;
  margin: 0 auto;
  padding: 16px 24px 48px;
  display: grid;
  gap: 16px;
}

/* ---- stage ---- */
.stage {
  position: relative;
  height: min(72vh, 760px);
  min-height: 480px;
  border-radius: 22px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: #03050c;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.5), inset 0 0 120px rgba(25, 168, 255, 0.06);
}
.stage::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse at center, transparent 55%, rgba(3, 5, 12, 0.75));
}
.hud {
  position: absolute;
  z-index: 2;
}
.top-left {
  top: 16px;
  left: 16px;
  max-width: 340px;
  padding: 14px 18px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(5, 8, 20, 0.78), rgba(5, 8, 20, 0.35));
  border: 1px solid rgba(120, 160, 255, 0.1);
  backdrop-filter: blur(6px);
  pointer-events: none;
}
.eyebrow {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-dim);
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--text-dim);
}
.dot.live {
  background: var(--accent);
  box-shadow: 0 0 12px var(--accent);
  animation: blink 1.2s ease-in-out infinite;
}
h1 {
  margin: 6px 0 2px;
  font-size: clamp(26px, 3.2vw, 40px);
  line-height: 1.05;
  background: linear-gradient(90deg, #fff, #9fe9ff 40%, #ff9df8);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.phase {
  margin: 0 0 14px;
  color: var(--accent);
  font-size: 14px;
}
.hud-stats {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(3, auto);
  gap: 10px 22px;
}
.hud-stats dt {
  font-size: 11px;
  color: var(--text-dim);
}
.hud-stats dd {
  margin: 0;
  font-family: var(--mono);
  font-size: 20px;
  text-shadow: 0 0 18px rgba(61, 255, 197, 0.35);
}
.top-right {
  top: 18px;
  right: 18px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.top-right .btn {
  background: rgba(5, 8, 20, 0.6);
  font-size: 13px;
}
.legend {
  right: 20px;
  bottom: 86px;
  display: grid;
  gap: 4px;
  font-size: 11px;
  color: var(--text-dim);
  pointer-events: none;
}
.legend span {
  display: flex;
  align-items: center;
  gap: 6px;
}
.legend i {
  width: 18px;
  height: 3px;
  border-radius: 2px;
  background: var(--c);
  box-shadow: 0 0 8px var(--c);
}
.dock {
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 8px;
  border-radius: 16px;
  border: 1px solid var(--border);
  background: rgba(5, 8, 20, 0.72);
  backdrop-filter: blur(14px);
  max-width: calc(100% - 24px);
  flex-wrap: wrap;
  justify-content: center;
}
.btn.big {
  padding: 10px 22px;
  font-weight: 600;
}

/* ---- timeline ---- */
.timeline-head {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.timeline-head .panel-title {
  margin: 0;
}
.hint {
  font-size: 12px;
  color: var(--text-dim);
}
.timeline-actions {
  margin-left: auto;
  display: flex;
  gap: 6px;
}
.scrubber {
  width: 100%;
  margin: 14px 0 6px;
  accent-color: var(--accent);
}
.sparkline {
  height: 34px;
  display: flex;
  align-items: flex-end;
  gap: 1px;
}
.sparkline span {
  flex: 1;
  min-width: 1px;
  border-radius: 2px 2px 0 0;
  background: linear-gradient(to top, rgba(25, 168, 255, 0.25), rgba(61, 255, 197, 0.7));
  transition: height 0.4s;
}
.sparkline span.current {
  background: var(--gold);
  box-shadow: 0 0 10px var(--gold);
}

/* ---- grid ---- */
.grid {
  display: grid;
  grid-template-columns: minmax(280px, 1fr) minmax(320px, 1.6fr) minmax(280px, 1fr);
  gap: 16px;
  align-items: start;
}
.weights {
  grid-column: 1 / -1;
}
.agent-stats {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.agent-stats div {
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid var(--border);
}
.agent-stats span {
  display: block;
  font-size: 11px;
  color: var(--text-dim);
}
.agent-stats strong {
  font-family: var(--mono);
  font-size: 17px;
}
.agent-stats strong.random {
  color: var(--gold);
}
.decision {
  margin-top: 12px;
  display: grid;
  gap: 6px;
}
.q {
  display: grid;
  grid-template-columns: 84px 1fr 52px;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-dim);
}
.q em {
  font-style: normal;
  font-family: var(--mono);
  text-align: right;
}
.bar {
  height: 8px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.05);
  overflow: hidden;
}
.bar i {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, #19a8ff, #3dffc5);
  transition: width 0.25s ease-out;
}
.q.chosen {
  color: var(--gold);
}
.q.chosen .bar i {
  background: linear-gradient(90deg, #ff9d3d, #ffd36b);
  box-shadow: 0 0 12px rgba(255, 211, 107, 0.6);
}
.charts {
  display: grid;
  gap: 14px;
}
.charts .panel-title {
  margin-bottom: 0;
}
.chart-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.setup {
  display: grid;
  gap: 8px;
}
.setup label {
  font-size: 12px;
  color: var(--text-dim);
  margin-top: 4px;
}
.builder {
  display: grid;
  gap: 6px;
}
.layer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: rgba(25, 168, 255, 0.06);
  font-size: 13px;
}
.layer.fixed {
  background: rgba(0, 0, 0, 0.25);
  color: var(--text-dim);
}
.layer strong {
  font-family: var(--mono);
  min-width: 28px;
  text-align: center;
}
.stepper {
  display: flex;
  align-items: center;
  gap: 4px;
}
.stepper .btn {
  padding: 2px 9px;
}
.stepper .remove {
  color: var(--danger);
}
.btn.add {
  justify-content: center;
  border-style: dashed;
  font-size: 13px;
}
.config {
  margin: 8px 0 0;
  display: grid;
  gap: 6px;
  font-size: 13px;
}
.config div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 6px;
  border-bottom: 1px dashed rgba(120, 160, 255, 0.12);
}
.config dt {
  color: var(--text-dim);
}
.config dd {
  margin: 0;
  font-family: var(--mono);
  text-align: right;
}
.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

@keyframes blink {
  50% {
    opacity: 0.35;
  }
}

@media (max-width: 1100px) {
  .grid {
    grid-template-columns: 1fr 1fr;
  }
  .weights {
    grid-column: 1 / -1;
  }
}
@media (max-width: 720px) {
  .dashboard {
    padding: 12px 16px 40px;
  }
  .grid {
    grid-template-columns: 1fr;
  }
  .stage {
    height: 78vh;
    min-height: 560px;
  }
  .hud-stats {
    grid-template-columns: repeat(3, auto);
    gap: 6px 14px;
  }
  .hud-stats dd {
    font-size: 16px;
  }
  .top-right {
    top: auto;
    bottom: 150px;
    right: 12px;
  }
  .legend {
    display: none;
  }
  .chart-pair {
    grid-template-columns: 1fr;
  }
}
</style>
