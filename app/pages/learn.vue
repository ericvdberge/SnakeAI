<script setup lang="ts">
import type { NetworkSceneData } from '../../layers/neural/app/composables/useNetworkScene'
import type { SavedBestRun } from '../../layers/neural/app/composables/useTraining'
import type { SnakeView } from '../../layers/snake/app/composables/useSnakeGame'

useHead({ title: 'Learn · SnakeAI' })

const training = useSnakeTraining()
const { bestRun, episodes, running, frame } = training

// ---- The run on screen (a newer best doesn't interrupt a replay that is playing) ----
const run = shallowRef<SavedBestRun<SnakeView> | null>(bestRun.value)
const total = computed(() => run.value?.steps.length ?? 0)
const replay = useRunReplay(total, 8)
const newerBest = computed(() => bestRun.value && run.value && bestRun.value !== run.value ? bestRun.value : null)

function loadRun(next: SavedBestRun<SnakeView> | null, autoplay = false) {
  run.value = next
  replay.pause()
  replay.seek(0)
  if (autoplay && next) replay.play()
}
watch(bestRun, (next) => {
  if (!run.value || !replay.playing.value) loadRun(next)
})

function trainNow() {
  training.setSpeed(Infinity)
  training.start()
}

// ---- What is on screen at the current position ----
const atEnd = computed(() => replay.index.value >= total.value)
const step = computed(() => run.value?.steps[Math.min(replay.index.value, total.value - 1)] ?? null)
const view = computed(() => (atEnd.value ? run.value?.finalView : step.value?.view) ?? null)
const weights = computed(() => run.value?.weights.map(w => Float32Array.from(w.flat())) ?? [])
const sceneData = computed<NetworkSceneData | null>(() => step.value
  ? { weights: weights.value, activations: step.value.activations.map(a => Float32Array.from(a)), action: step.value.action }
  : null)

const inputs = computed(() => (run.value?.observationLabels ?? []).map((label, i) => ({ label, on: (step.value?.activations[0]?.[i] ?? 0) > 0.5 })))
const decision = computed(() => {
  const s = step.value
  if (!s || !run.value) return []
  const min = Math.min(...s.qValues)
  const max = Math.max(...s.qValues)
  return s.qValues.map((q, i) => ({ label: run.value!.actionLabels[i]!, q, share: max - min < 1e-9 ? 0.5 : (q - min) / (max - min), chosen: i === s.action }))
})

/** The most active neuron of the first hidden layer, worked out by hand (with the weights from the end of the game). */
const neuron = computed(() => {
  const s = step.value
  const r = run.value
  if (!s || !r) return null
  const hidden = s.activations[1] ?? []
  const n = hidden.indexOf(Math.max(...hidden))
  const bias = r.biases[0]![n]!
  const terms = r.observationLabels
    .map((label, i) => ({ label, x: s.activations[0]![i]!, w: r.weights[0]![n]![i]! }))
    .filter(t => t.x !== 0)
  const sum = terms.reduce((acc, t) => acc + t.w * t.x, bias)
  return { index: n, bias, terms, sum, output: Math.max(0, sum) }
})

const lastReward = computed(() => {
  const s = step.value
  if (!s) return ''
  if (s.reward >= 10) return '+10 · ate the apple'
  if (s.reward <= -10) return '−10 · crashed'
  return s.reward > 0 ? '+0.1 · closer to the apple' : '−0.15 · further from the apple'
})

// The live curve while training; otherwise the saved curve that led to the best run.
const scoreSeries = computed(() => {
  const live = episodes.value.length > 0
  const curve = run.value?.curve
  return [
    { label: 'score', values: live ? episodes.value.map(e => e.score) : curve?.score ?? [], color: '#19a8ff', fill: true },
    { label: 'avg 100', values: live ? episodes.value.map(e => e.avgScore) : curve?.avgScore ?? [], color: '#3dffc5' },
  ]
})

// ---- Guided tour of one move ----
const tourOpen = ref(false)
const tourIndex = ref(0)
function openTour() {
  replay.pause()
  tourIndex.value = Math.min(replay.index.value, total.value - 1)
  tourOpen.value = true
}
function closeTour() {
  replay.seek(tourIndex.value)
  tourOpen.value = false
}

const fmt = (v: number) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2)
const SPEEDS = [0.5, 1, 2, 4]
</script>

<template>
  <div class="learn">
    <header class="intro">
      <p class="eyebrow">Learn</p>
      <h1>How a snake learns to play</h1>
      <p>
        This is the best game the network has played so far. Replay it move by move: on the left the board,
        on the right the neural network that chose every move. Below, what it saw, what it thought, and how it learned.
      </p>
    </header>

    <!-- Training status -->
    <section class="panel status">
      <div>
        <strong>{{ running ? 'Training in the background' : episodes.length ? 'Training paused' : bestRun ? 'Your saved best run' : 'Not trained yet' }}</strong>
        <span v-if="episodes.length">
          episode {{ frame?.episode ?? 0 }} · best score {{ bestRun?.score ?? 0 }} · average {{ episodes.at(-1)!.avgScore.toFixed(1) }}
        </span>
        <span v-else-if="bestRun">Best score {{ bestRun.score }}, saved in this browser. Train more to try to beat it (a fresh network starts learning).</span>
        <span v-else>Start training and the best game shows up here within seconds.</span>
      </div>
      <div class="status-actions">
        <button v-if="!running" type="button" class="btn primary" @click="trainNow">Train {{ bestRun ? 'more' : 'now' }}</button>
        <button v-else type="button" class="btn" @click="training.pause()">Pause training</button>
        <button v-if="newerBest" type="button" class="btn new-best" @click="loadRun(newerBest, true)">
          New best: {{ newerBest.score }} · watch it
        </button>
      </div>
    </section>

    <!-- Replay theater -->
    <section v-if="run" class="theater">
      <div class="panel board">
        <div class="board-head">
          <h2 class="panel-title">Best run · episode {{ run.episode }}</h2>
          <span class="score">score <strong>{{ view?.score ?? 0 }}</strong> / {{ run.score }}</span>
        </div>
        <SnakeBoard :view="view" sensors />
        <p class="reward" :class="{ good: (step?.reward ?? 0) > 0, bad: (step?.reward ?? 0) < 0 }">
          <template v-if="atEnd">Game over · {{ view?.deathCause }}</template>
          <template v-else>Move {{ replay.index.value + 1 }}: {{ run.actionLabels[step!.action] }} → {{ lastReward }}</template>
        </p>
      </div>
      <div class="network">
        <ClientOnly>
          <NetworkScene
            :sizes="run.sizes"
            :observation-labels="run.observationLabels"
            :action-labels="run.actionLabels"
            :data="sceneData"
            :q-values="step?.qValues"
            centered
          />
        </ClientOnly>
        <button type="button" class="tour-cta" @click="openTour">
          <span class="spark" aria-hidden="true" />
          Explain this move step by step
        </button>
      </div>

      <div class="panel transport">
        <button type="button" class="btn" aria-label="Previous move" @click="replay.step(-1)">‹</button>
        <button type="button" class="btn primary play" @click="replay.toggle()">{{ replay.playing.value ? 'Pause' : atEnd ? 'Replay' : 'Play' }}</button>
        <button type="button" class="btn" aria-label="Next move" @click="replay.step(1)">›</button>
        <input
          type="range"
          class="scrub"
          min="0"
          :max="total"
          :value="replay.index.value"
          aria-label="Move"
          @input="replay.pause(); replay.seek(Number(($event.target as HTMLInputElement).value))"
        >
        <span class="counter">{{ Math.min(replay.index.value + 1, total) }} / {{ total }}</span>
        <div class="chips" role="group" aria-label="Replay speed">
          <button v-for="s in SPEEDS" :key="s" type="button" class="btn" :class="{ active: replay.speed.value === s }" @click="replay.speed.value = s">{{ s }}×</button>
        </div>
      </div>
    </section>

    <MoveTour v-if="tourOpen && run" v-model:index="tourIndex" :run="run" @close="closeTour" />

    <section v-if="!run" class="panel empty">
      <h2>No best run yet</h2>
      <p>Press <strong>Train now</strong>: the snake starts learning in the background, and its best game shows up here within seconds.</p>
    </section>

    <!-- Inside this move -->
    <section v-if="run && step" class="inside">
      <div class="panel">
        <h2 class="panel-title">1 · What it sees</h2>
        <p class="lead">11 yes/no sensors are the network's only view of the world.</p>
        <ul class="sensors">
          <li v-for="s in inputs" :key="s.label" :class="{ on: s.on }">{{ s.label }}</li>
        </ul>
      </div>

      <div v-if="neuron" class="panel">
        <h2 class="panel-title">2 · One neuron thinks</h2>
        <p class="lead">Hidden neuron {{ neuron.index + 1 }} (the most active one right now): bias + Σ weight × input, then relu.</p>
        <div class="math mono">
          <div class="row"><span>bias</span><em>{{ fmt(neuron.bias) }}</em></div>
          <div v-for="t in neuron.terms" :key="t.label" class="row">
            <span>{{ t.label }} ({{ t.x }}) × weight</span><em>{{ fmt(t.w * t.x) }}</em>
          </div>
          <div class="row total"><span>sum</span><em>{{ fmt(neuron.sum) }}</em></div>
          <div class="row total"><span>relu(sum) = output</span><em>{{ neuron.output.toFixed(2) }}</em></div>
        </div>
        <p class="note">Weights from the end of this game; they kept shifting a little while it played.</p>
      </div>

      <div class="panel">
        <h2 class="panel-title">3 · It picks a move</h2>
        <p class="lead">The outputs are Q-values: how much future reward each move should bring. Highest wins.</p>
        <div class="decision">
          <div v-for="d in decision" :key="d.label" class="q" :class="{ chosen: d.chosen }">
            <span>{{ d.label }}</span>
            <div class="bar"><i :style="{ width: `${6 + d.share * 94}%` }" /></div>
            <em class="mono">{{ d.q.toFixed(2) }}</em>
          </div>
        </div>
        <p v-if="step.explored" class="note explore">This move was random: it was still exploring (ε-greedy).</p>
      </div>
    </section>

    <!-- How it learns -->
    <section class="lessons">
      <h2>How it learned this</h2>
      <div class="cards">
        <article class="panel">
          <span class="num">1</span>
          <h3>Try things</h3>
          <p>At first every move is random. After each game it explores a little less (ε shrinks from 1 towards 0.01) and trusts its network more.</p>
        </article>
        <article class="panel">
          <span class="num">2</span>
          <h3>Get rewards</h3>
          <p>+10 for an apple, −10 for crashing, and a tiny +0.1 / −0.15 for moving closer to or further from the apple. Every move is remembered.</p>
        </article>
        <article class="panel">
          <span class="num">3</span>
          <h3>Set a target</h3>
          <p>For a remembered move, what should its Q-value have been? <span class="mono">reward + 0.9 × best Q-value of the next state</span>. The gap is the error.</p>
        </article>
        <article class="panel">
          <span class="num">4</span>
          <h3>Nudge the weights</h3>
          <p>Backpropagation works out how much each weight caused the error; gradient descent moves it a little the other way: <span class="mono">weight −= 0.03 × gradient</span>.</p>
        </article>
      </div>
      <div class="panel curve">
        <MetricChart title="Learning curve" :series="scoreSeries" :y-min="0" :format="(v: number) => v.toFixed(0)" />
        <p class="note">
          Every point is one game. The code is short and commented: start with
          <span class="mono">layers/neural/app/composables/useNeuralNetwork.ts</span>.
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.learn {
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px 24px 64px;
  display: grid;
  gap: 18px;
}
.intro h1 {
  margin: 4px 0 8px;
  font-size: clamp(28px, 4vw, 44px);
  background: linear-gradient(90deg, #fff, #9fe9ff 45%, #ff9df8);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.intro p {
  margin: 0;
  max-width: 760px;
  color: var(--text-dim);
  line-height: 1.6;
}
.eyebrow {
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--accent) !important;
}

.status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 16px;
}
.status strong {
  display: block;
}
.status span {
  font-size: 13px;
  color: var(--text-dim);
}
.status-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.new-best {
  border-color: rgba(255, 211, 107, 0.6);
  color: var(--gold);
  animation: glow 1.6s ease-in-out infinite;
}

/* theater */
.theater {
  display: grid;
  grid-template-columns: minmax(280px, 400px) 1fr;
  gap: 16px;
}
.board-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}
.score {
  font-size: 13px;
  color: var(--text-dim);
}
.score strong {
  font-family: var(--mono);
  font-size: 22px;
  color: var(--text);
}
.reward {
  margin: 10px 0 0;
  font-size: 14px;
  color: var(--text-dim);
  min-height: 20px;
}
.reward.good {
  color: var(--accent);
}
.reward.bad {
  color: var(--danger);
}
.network {
  position: relative;
  min-height: 460px;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: #03050c;
}
.tour-cta {
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 10px 20px;
  border-radius: 999px;
  border: 1px solid rgba(255, 211, 107, 0.6);
  background: linear-gradient(135deg, rgba(255, 157, 61, 0.25), rgba(255, 211, 107, 0.15));
  color: var(--gold);
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 0 30px rgba(255, 211, 107, 0.25);
  animation: cta-glow 2.4s ease-in-out infinite;
  white-space: nowrap;
}
.tour-cta:hover {
  background: linear-gradient(135deg, rgba(255, 157, 61, 0.4), rgba(255, 211, 107, 0.25));
}
.tour-cta:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 3px;
}
.spark {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--gold);
  box-shadow: 0 0 12px var(--gold);
}
@keyframes cta-glow {
  50% {
    box-shadow: 0 0 46px rgba(255, 211, 107, 0.45);
  }
}
.transport {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  flex-wrap: wrap;
}
.transport .play {
  min-width: 90px;
  justify-content: center;
}
.scrub {
  flex: 1;
  min-width: 160px;
  accent-color: var(--accent);
}
.counter {
  font-family: var(--mono);
  font-size: 13px;
  color: var(--text-dim);
  min-width: 72px;
  text-align: right;
}

.empty {
  text-align: center;
  padding: 48px 16px;
}
.empty h2 {
  margin: 0 0 8px;
}
.empty p {
  margin: 0;
  color: var(--text-dim);
}

/* inside this move */
.inside {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}
.lead {
  margin: -4px 0 12px;
  font-size: 14px;
  color: var(--text-dim);
  line-height: 1.5;
}
.sensors {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sensors li {
  font-size: 12px;
  font-family: var(--mono);
  padding: 4px 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  color: rgba(200, 215, 255, 0.45);
  transition: all 0.2s;
}
.sensors li.on {
  color: #7dffc0;
  border-color: rgba(125, 255, 192, 0.5);
  background: rgba(125, 255, 192, 0.08);
  box-shadow: 0 0 12px rgba(125, 255, 192, 0.25);
}
.math {
  display: grid;
  gap: 4px;
  font-size: 13px;
}
.math .row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  color: var(--text-dim);
}
.math em {
  font-style: normal;
  color: var(--text);
}
.math .total {
  border-top: 1px dashed rgba(120, 160, 255, 0.25);
  padding-top: 4px;
  color: var(--accent);
}
.note {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--text-dim);
}
.note.explore {
  color: var(--gold);
}
.decision {
  display: grid;
  gap: 8px;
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
  transition: width 0.2s ease-out;
}
.q.chosen {
  color: var(--gold);
}
.q.chosen .bar i {
  background: linear-gradient(90deg, #ff9d3d, #ffd36b);
  box-shadow: 0 0 12px rgba(255, 211, 107, 0.6);
}

/* lessons */
.lessons h2 {
  margin: 12px 0 12px;
  font-size: 24px;
}
.cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.cards article {
  position: relative;
}
.cards h3 {
  margin: 6px 0 6px;
  font-size: 17px;
}
.cards p {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--text-dim);
}
.num {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  font-family: var(--mono);
  font-weight: 600;
  color: #03050c;
  background: linear-gradient(135deg, var(--accent), var(--accent-2));
  box-shadow: 0 0 16px rgba(61, 255, 197, 0.4);
}
.curve {
  margin-top: 16px;
}

@keyframes glow {
  50% {
    box-shadow: 0 0 18px rgba(255, 211, 107, 0.45);
  }
}

@media (max-width: 980px) {
  .theater,
  .inside {
    grid-template-columns: 1fr;
  }
  .cards {
    grid-template-columns: 1fr 1fr;
  }
  .network {
    min-height: 380px;
  }
}
@media (max-width: 560px) {
  .learn {
    padding: 16px 16px 48px;
  }
  .cards {
    grid-template-columns: 1fr;
  }
}
</style>
