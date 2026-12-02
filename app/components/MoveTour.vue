<script setup lang="ts">
import type { SceneFocus } from '../../layers/neural/app/composables/useNetworkScene'
import type { SavedBestRun } from '../../layers/neural/app/composables/useTraining'
import type { SnakeView } from '../../layers/snake/app/composables/useSnakeGame'

/**
 * A guided, step-by-step tour of one move through the network.
 * Each chapter focuses on one part (the rest is blurred) and a card explains it with the real numbers.
 */
const props = defineProps<{
  run: SavedBestRun<SnakeView>
  index: number
}>()
const emit = defineEmits<{
  'close': []
  'update:index': [index: number]
}>()

const explanation = computed(() => useMoveExplanation(props.run, props.index))
const outputLayer = computed(() => props.run.sizes.length - 1)

interface Chapter {
  id: string
  title: string
  focus: SceneFocus | null
  /** Show the weights after one learning step (the changed ones flash gold). */
  after?: boolean
  /** Put the board in the spotlight too. */
  board?: boolean
}

const chapters = computed<Chapter[]>(() => {
  const e = explanation.value
  const out = outputLayer.value
  const everything = props.run.sizes.map((_, l) => l)
  return [
    { id: 'see', title: 'What the snake sees', focus: { layers: [0] }, board: true },
    ...e.neurons.map(n => ({
      id: `neuron-${n.layer}`,
      title: n.layer === 1 ? 'A neuron adds things up' : 'The next layer builds on that',
      focus: { layers: [n.layer - 1, n.layer], neuron: { layer: n.layer, index: n.neuron } },
    })),
    { id: 'answer', title: 'Its answer: how good is each move?', focus: { layers: [out], neuron: { layer: out, index: e.action } } },
    { id: 'move', title: 'The move, and what the game says', focus: { layers: [] }, board: true },
    { id: 'target', title: 'What should it have said?', focus: { layers: [out], neuron: { layer: out, index: e.action } } },
    { id: 'backprop', title: 'Backpropagation: who is to blame?', focus: { layers: everything, backward: true } },
    {
      id: 'adjust',
      title: 'Gradient descent: nudge the weights',
      focus: { layers: everything, connections: e.topChanges.map(c => [c.layer, c.neuron, c.input] as [number, number, number]) },
      after: true,
    },
    { id: 'repeat', title: '…and again, thousands of times', focus: null, after: true },
  ]
})

const chapterIndex = ref(0)
const chapter = computed(() => chapters.value[Math.min(chapterIndex.value, chapters.value.length - 1)]!)
const isLast = computed(() => chapterIndex.value >= chapters.value.length - 1)
watch(() => props.index, () => (chapterIndex.value = 0))

function next() {
  if (!isLast.value) chapterIndex.value++
  else nextMove()
}
function back() {
  if (chapterIndex.value > 0) chapterIndex.value--
}
function nextMove() {
  if (props.index < props.run.steps.length - 1) emit('update:index', props.index + 1)
  else chapterIndex.value = 0
}

// ---- Autoplay: move on by itself every few seconds ----
const autoplay = ref(false)
let autoplayTimer: ReturnType<typeof setInterval> | null = null
watch(autoplay, (on) => {
  if (autoplayTimer) clearInterval(autoplayTimer)
  autoplayTimer = on ? setInterval(next, 7000) : null
})

function onKey(event: KeyboardEvent) {
  if (event.key === 'ArrowRight') next()
  else if (event.key === 'ArrowLeft') back()
  else if (event.key === 'Escape') emit('close')
  else if (event.key === ' ') {
    event.preventDefault()
    autoplay.value = !autoplay.value
  }
}
onMounted(() => {
  window.addEventListener('keydown', onKey)
  document.body.style.overflow = 'hidden' // the tour covers the page; don't scroll behind it
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
  if (autoplayTimer) clearInterval(autoplayTimer)
})

// ---- What the scene and the board show ----
const sceneData = computed(() => {
  const e = explanation.value
  const weights = chapter.value.after ? e.weightsAfter : props.run.weights
  return {
    weights: weights.map(w => Float32Array.from(w.flat())),
    activations: e.activations.map(a => Float32Array.from(a)),
    action: e.action,
  }
})
const view = computed(() => {
  const showAfterMove = ['move', 'target', 'backprop', 'adjust', 'repeat'].includes(chapter.value.id)
  const steps = props.run.steps
  if (!showAfterMove) return steps[props.index]!.view
  return steps[props.index + 1]?.view ?? props.run.finalView
})

// ---- Helpers for the cards ----
const fmt = (v: number, digits = 2) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}`
const rewardMeaning = computed(() => {
  const r = explanation.value.reward
  if (r >= 10) return 'it ate the apple'
  if (r <= -10) return 'it crashed'
  return r > 0 ? 'it moved closer to the apple' : 'it moved away from the apple'
})
const qBars = computed(() => {
  const q = explanation.value.qValues
  const min = Math.min(...q)
  const max = Math.max(...q)
  return q.map((value, i) => ({
    label: props.run.actionLabels[i]!,
    value,
    share: max - min < 1e-9 ? 0.5 : (value - min) / (max - min),
    chosen: i === explanation.value.action,
  }))
})
const neuronFor = (id: string) => explanation.value.neurons.find(n => `neuron-${n.layer}` === id)!
const layerName = (layer: number) => (layer === 0 ? 'inputs' : layer === outputLayer.value ? 'outputs' : `hidden layer ${layer}`)
const inputName = (layer: number, input: number) => (layer === 0 ? props.run.observationLabels[input]! : `neuron ${input + 1}`)
const outputName = (layer: number, neuron: number) => (layer + 1 === outputLayer.value ? props.run.actionLabels[neuron]! : `neuron ${neuron + 1}`)
const totalWeights = computed(() => props.run.weights.reduce((total, w) => total + w.length * w[0]!.length, 0))
</script>

<template>
  <Teleport to="body">
    <div class="tour" role="dialog" aria-modal="true" aria-label="Step-by-step tour of one move">
      <header class="bar">
        <div class="where">
          <span class="badge">Move {{ index + 1 }} / {{ run.steps.length }}</span>
          <span class="dots" role="tablist" aria-label="Chapters">
            <button
              v-for="(c, i) in chapters"
              :key="c.id"
              type="button"
              :class="{ active: i === chapterIndex, done: i < chapterIndex }"
              :aria-label="`Chapter ${i + 1}: ${c.title}`"
              @click="chapterIndex = i"
            />
          </span>
        </div>
        <div class="bar-actions">
          <button type="button" class="btn" :class="{ active: autoplay }" @click="autoplay = !autoplay">
            {{ autoplay ? 'Autoplay on' : 'Autoplay' }}
          </button>
          <button type="button" class="btn close" aria-label="Close the tour" @click="emit('close')">✕</button>
        </div>
      </header>

      <div class="body">
        <aside class="side" :class="{ lit: chapter.board }">
          <SnakeBoard :view="view" sensors />
          <p class="side-note">
            {{ ['move', 'target', 'backprop', 'adjust', 'repeat'].includes(chapter.id) ? 'After the move' : 'Before the move' }} ·
            score {{ view.score }}
          </p>
        </aside>

        <section class="stage">
          <NetworkScene
            :sizes="run.sizes"
            :observation-labels="run.observationLabels"
            :action-labels="run.actionLabels"
            :data="sceneData"
            :q-values="explanation.qValues"
            :focus="chapter.focus"
            spotlight
            centered
          />
        </section>

        <Transition name="card" mode="out-in">
            <article :key="`${index}-${chapter.id}`" class="card">
              <p class="eyebrow">Step {{ chapterIndex + 1 }} of {{ chapters.length }}</p>
              <h2>{{ chapter.title }}</h2>

              <!-- 1. Inputs -->
              <template v-if="chapter.id === 'see'">
                <p>The network never sees the board. It gets {{ explanation.sensors.length }} numbers: <strong>1</strong> for yes, <strong>0</strong> for no.</p>
                <ul class="sensors">
                  <li v-for="(s, i) in explanation.sensors" :key="s.label" :class="{ on: s.on }" :style="{ '--i': i }">
                    {{ s.label }} <b>{{ s.on ? 1 : 0 }}</b>
                  </li>
                </ul>
                <p class="hint">On the board: A, R and L are the cells ahead, to the right and to the left. Red means danger.</p>
              </template>

              <!-- 2. Hidden neurons -->
              <template v-else-if="chapter.id.startsWith('neuron-')">
                <p>
                  Every neuron in {{ layerName(neuronFor(chapter.id).layer) }} computes
                  <code>bias + Σ input × weight</code>, then relu (negative → 0).
                  Here is neuron {{ neuronFor(chapter.id).neuron + 1 }}, the most active one:
                </p>
                <div class="math">
                  <div class="row" style="--i: 0"><span>bias</span><em>{{ fmt(neuronFor(chapter.id).bias) }}</em></div>
                  <div v-for="(t, i) in neuronFor(chapter.id).terms" :key="t.label" class="row" :style="{ '--i': i + 1 }">
                    <span>{{ t.label }} <small>{{ t.input.toFixed(2) }} × {{ t.weight.toFixed(2) }}</small></span>
                    <em>{{ fmt(t.product) }}</em>
                  </div>
                  <div v-if="neuronFor(chapter.id).restCount" class="row muted" :style="{ '--i': 5 }">
                    <span>{{ neuronFor(chapter.id).restCount }} smaller ones</span><em>{{ fmt(neuronFor(chapter.id).rest) }}</em>
                  </div>
                  <div class="row total" :style="{ '--i': 6 }"><span>sum</span><em>{{ fmt(neuronFor(chapter.id).sum) }}</em></div>
                  <div class="row total big" :style="{ '--i': 7 }"><span>relu(sum) → output</span><em>{{ neuronFor(chapter.id).output.toFixed(2) }}</em></div>
                </div>
                <p class="hint">
                  {{ neuronFor(chapter.id).layer === 1
                    ? 'Only the sensors that are on (1) add anything; the weights decide how much each one counts.'
                    : 'Its inputs are the outputs of the previous layer, so it combines patterns into bigger patterns.' }}
                </p>
              </template>

              <!-- 3. Outputs -->
              <template v-else-if="chapter.id === 'answer'">
                <p>The output layer has one neuron per move. Each one says how many points that move should bring from now on: its <strong>Q-value</strong>.</p>
                <div class="bars">
                  <div v-for="(b, i) in qBars" :key="b.label" class="q" :class="{ chosen: b.chosen }" :style="{ '--i': i }">
                    <span>{{ b.label }}</span>
                    <div class="qbar"><i :style="{ width: `${6 + b.share * 94}%` }" /></div>
                    <em>{{ b.value.toFixed(2) }}</em>
                  </div>
                </div>
                <p v-if="explanation.explored" class="hint warn">This time it picked a <strong>random</strong> move: it was still exploring (epsilon-greedy).</p>
                <p v-else-if="explanation.bestNow !== explanation.action" class="hint">It picked {{ explanation.actionLabel }}. With the weights from the end of the game it would now prefer {{ run.actionLabels[explanation.bestNow] }}: it kept learning while playing.</p>
                <p v-else class="hint">It picks the highest one: <strong>{{ explanation.actionLabel }}</strong>.</p>
              </template>

              <!-- 4. The move -->
              <template v-else-if="chapter.id === 'move'">
                <p>The snake goes <strong>{{ explanation.actionLabel }}</strong>, and the game hands out a reward, because {{ rewardMeaning }}:</p>
                <p class="reward" :class="{ good: explanation.reward > 0, bad: explanation.reward < 0 }">{{ fmt(explanation.reward, explanation.reward % 1 ? 2 : 0) }}</p>
                <p class="hint">+10 apple · −10 crash · +0.1 closer · −0.15 further. That's all the feedback it ever gets.</p>
              </template>

              <!-- 5. The target -->
              <template v-else-if="chapter.id === 'target'">
                <p>Now it checks its guess. What was this move <em>really</em> worth? What it got, plus a bit less than the best it can expect next:</p>
                <div class="formula">
                  <span class="chip">reward <b>{{ fmt(explanation.reward) }}</b></span>
                  <template v-if="explanation.nextBest !== null">
                    <span class="op">+</span>
                    <span class="chip">{{ explanation.gamma }} × best next <b>{{ explanation.nextBest.toFixed(2) }}</b></span>
                  </template>
                  <span class="op">=</span>
                  <span class="chip hot">real value <b>{{ explanation.realValue.toFixed(2) }}</b></span>
                </div>
                <p v-if="explanation.done" class="hint">The game ended with this move, so nothing comes after: the real value is just the reward.</p>
                <div class="compare">
                  <div><span>its guess</span><b>{{ explanation.guess.toFixed(2) }}</b></div>
                  <div class="arrow">→</div>
                  <div><span>real value</span><b>{{ explanation.realValue.toFixed(2) }}</b></div>
                  <div class="err" :class="{ up: explanation.error > 0 }"><span>error</span><b>{{ fmt(explanation.error) }}</b></div>
                </div>
                <p class="hint">It was {{ explanation.error > 0 ? 'too pessimistic' : 'too optimistic' }}. It will move its guess at most 1 point per step: {{ fmt(explanation.correction) }}.</p>
              </template>

              <!-- 6. Backpropagation -->
              <template v-else-if="chapter.id === 'backprop'">
                <p>The error starts at the {{ explanation.actionLabel }} output and flows <strong>backwards</strong> through the same connections, layer by layer.</p>
                <ol class="flow">
                  <li v-for="(size, l) in [...run.sizes].reverse()" :key="l" :style="{ '--i': l }">
                    <b>{{ layerName(run.sizes.length - 1 - l) }}</b> <small>{{ size }} neurons</small>
                  </li>
                </ol>
                <p class="hint">On the way, every weight gets a <strong>gradient</strong>: how much the error would change if that weight grew a little. Big gradient = big part of the blame.</p>
              </template>

              <!-- 7. Gradient descent -->
              <template v-else-if="chapter.id === 'adjust'">
                <p>Every weight takes a small step against its gradient: <code>weight −= {{ explanation.learningRate }} × gradient</code>. The biggest changes glow gold:</p>
                <div class="changes">
                  <div v-for="(c, i) in explanation.topChanges.slice(0, 5)" :key="i" class="change" :style="{ '--i': i }">
                    <span>{{ inputName(c.layer, c.input) }} → {{ outputName(c.layer, c.neuron) }}</span>
                    <em>{{ c.before.toFixed(3) }} → <b>{{ c.after.toFixed(3) }}</b></em>
                  </div>
                </div>
                <p class="hint">{{ explanation.changedCount }} of {{ totalWeights }} weights moved: only the ones that took part in this move.</p>
              </template>

              <!-- 8. Repeat -->
              <template v-else>
                <p>That was one move. After <em>every</em> move the agent does this for 32 random moves from its memory at once. The steps are tiny, but after thousands of them the weights point the snake towards apples and away from walls.</p>
                <div class="cycle">
                  <span>see</span><i>→</i><span>think</span><i>→</i><span>move</span><i>→</i><span>reward</span><i>→</i><span>learn</span><i>↺</i>
                </div>
              </template>

              <footer class="nav">
                <button type="button" class="btn" :disabled="chapterIndex === 0" @click="back">← Back</button>
                <button v-if="isLast" type="button" class="btn" @click="chapterIndex = 0">Again</button>
                <button type="button" class="btn primary" @click="next">{{ isLast ? 'Next move →' : 'Next →' }}</button>
              </footer>
            </article>
        </Transition>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.tour {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  grid-template-rows: auto 1fr;
  background: radial-gradient(1200px 700px at 60% 40%, #0a1430, #03050c 70%);
  color: var(--text);
  animation: tour-in 0.5s ease-out;
}
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  border-bottom: 1px solid var(--border);
}
.where {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.badge {
  font-family: var(--mono);
  font-size: 13px;
  padding: 4px 10px;
  border-radius: 8px;
  background: rgba(61, 255, 197, 0.1);
  color: var(--accent);
}
.dots {
  display: flex;
  gap: 6px;
}
.dots button {
  width: 22px;
  height: 6px;
  padding: 0;
  border: none;
  border-radius: 3px;
  background: rgba(120, 160, 255, 0.2);
  cursor: pointer;
  transition: background 0.3s, width 0.3s;
}
.dots button.done {
  background: rgba(61, 255, 197, 0.45);
}
.dots button.active {
  width: 40px;
  background: var(--accent);
  box-shadow: 0 0 12px var(--accent);
}
.bar-actions {
  display: flex;
  gap: 8px;
}
.close {
  width: 38px;
  justify-content: center;
}

.body {
  display: grid;
  grid-template-columns: minmax(220px, 280px) 1fr minmax(340px, 400px);
  grid-template-areas: 'side stage card';
  gap: 16px;
  padding: 16px;
  min-height: 0;
}
.side {
  grid-area: side;
}
.stage {
  grid-area: stage;
}
.side {
  align-self: start;
  padding: 12px;
  border-radius: 16px;
  border: 1px solid var(--border);
  background: var(--panel);
  opacity: 0.55;
  filter: blur(1.5px) saturate(0.6);
  transition: opacity 0.5s, filter 0.5s, box-shadow 0.5s;
}
.side.lit {
  opacity: 1;
  filter: none;
  box-shadow: 0 0 0 1px rgba(61, 255, 197, 0.4), 0 0 40px rgba(61, 255, 197, 0.2);
}
.side-note {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--text-dim);
}
.stage {
  position: relative;
  min-height: 0;
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: #03050c;
}

/* ---- the card ---- */
.card {
  grid-area: card;
  align-self: center;
  max-height: 100%;
  overflow: auto;
  padding: 20px 22px 16px;
  border-radius: 18px;
  background: linear-gradient(160deg, rgba(16, 24, 52, 0.92), rgba(8, 12, 28, 0.92));
  border: 1px solid rgba(120, 160, 255, 0.25);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6), 0 0 50px rgba(61, 255, 197, 0.08);
  backdrop-filter: blur(14px);
}
.card .eyebrow {
  margin: 0;
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--accent);
}
.card h2 {
  margin: 6px 0 10px;
  font-size: 22px;
  line-height: 1.2;
}
.card p {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.55;
  color: #c4cdeb;
}
.card .hint {
  font-size: 13px;
  color: var(--text-dim);
}
.card .warn {
  color: var(--gold);
}
.card code {
  font-family: var(--mono);
  font-size: 12.5px;
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(61, 255, 197, 0.1);
  color: var(--accent);
}

/* items appear one after another */
.sensors li,
.math .row,
.q,
.flow li,
.change {
  animation: rise 0.45s both;
  animation-delay: calc(var(--i, 0) * 90ms + 150ms);
}
.sensors {
  list-style: none;
  padding: 0;
  margin: 0 0 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sensors li {
  font-family: var(--mono);
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  color: rgba(200, 215, 255, 0.4);
}
.sensors li b {
  margin-left: 4px;
}
.sensors li.on {
  color: #7dffc0;
  border-color: rgba(125, 255, 192, 0.55);
  background: rgba(125, 255, 192, 0.1);
  box-shadow: 0 0 14px rgba(125, 255, 192, 0.3);
}
.math {
  display: grid;
  gap: 5px;
  margin-bottom: 12px;
  font-family: var(--mono);
  font-size: 13px;
}
.math .row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  color: #c4cdeb;
}
.math small {
  color: var(--text-dim);
  margin-left: 4px;
}
.math em {
  font-style: normal;
}
.math .muted {
  color: var(--text-dim);
}
.math .total {
  border-top: 1px dashed rgba(120, 160, 255, 0.3);
  padding-top: 5px;
  color: var(--accent);
}
.math .big em {
  font-size: 18px;
  text-shadow: 0 0 14px rgba(61, 255, 197, 0.6);
}
.bars {
  display: grid;
  gap: 8px;
  margin-bottom: 12px;
}
.q {
  display: grid;
  grid-template-columns: 86px 1fr 54px;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-dim);
}
.q em {
  font-family: var(--mono);
  font-style: normal;
  text-align: right;
}
.qbar {
  height: 10px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.06);
  overflow: hidden;
}
.qbar i {
  display: block;
  height: 100%;
  border-radius: 5px;
  background: linear-gradient(90deg, #19a8ff, #3dffc5);
  transform-origin: left;
  animation: grow 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  animation-delay: calc(var(--i, 0) * 120ms + 200ms);
}
.q.chosen {
  color: var(--gold);
}
.q.chosen .qbar i {
  background: linear-gradient(90deg, #ff9d3d, #ffd36b);
  box-shadow: 0 0 14px rgba(255, 211, 107, 0.7);
}
.reward {
  font-family: var(--mono);
  font-size: 54px !important;
  font-weight: 600;
  margin: 4px 0 10px !important;
  animation: pop 0.6s cubic-bezier(0.2, 1.6, 0.4, 1) both;
}
.reward.good {
  color: var(--accent) !important;
  text-shadow: 0 0 30px rgba(61, 255, 197, 0.6);
}
.reward.bad {
  color: var(--danger) !important;
  text-shadow: 0 0 30px rgba(255, 77, 122, 0.6);
}
.formula {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
}
.chip {
  padding: 6px 10px;
  border-radius: 10px;
  font-size: 12.5px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  animation: rise 0.45s both;
}
.chip b {
  font-family: var(--mono);
  margin-left: 4px;
}
.chip.hot {
  border-color: rgba(255, 211, 107, 0.6);
  color: var(--gold);
  box-shadow: 0 0 16px rgba(255, 211, 107, 0.25);
  animation-delay: 0.3s;
}
.op {
  color: var(--text-dim);
}
.compare {
  display: grid;
  grid-template-columns: 1fr auto 1fr 1fr;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}
.compare div:not(.arrow) {
  padding: 8px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid var(--border);
}
.compare span {
  display: block;
  font-size: 11px;
  color: var(--text-dim);
}
.compare b {
  font-family: var(--mono);
  font-size: 17px;
}
.compare .arrow {
  color: var(--text-dim);
}
.compare .err {
  border-color: rgba(255, 140, 60, 0.6) !important;
  color: #ffae6b;
  animation: pulse 1.6s ease-in-out infinite;
}
.flow {
  list-style: none;
  padding: 0;
  margin: 0 0 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.flow li {
  padding: 6px 10px;
  border-radius: 10px;
  font-size: 12.5px;
  border: 1px solid rgba(255, 140, 60, 0.5);
  background: rgba(255, 140, 60, 0.08);
  color: #ffc28f;
}
.flow li:not(:last-child)::after {
  content: '→';
  margin-left: 8px;
  color: rgba(255, 140, 60, 0.8);
}
.flow small {
  color: var(--text-dim);
  margin-left: 4px;
}
.changes {
  display: grid;
  gap: 5px;
  margin-bottom: 12px;
  font-size: 12.5px;
}
.change {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 8px;
  background: rgba(255, 211, 107, 0.06);
  border: 1px solid rgba(255, 211, 107, 0.25);
}
.change em {
  font-family: var(--mono);
  font-style: normal;
  color: var(--text-dim);
  white-space: nowrap;
}
.change b {
  color: var(--gold);
}
.cycle {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-bottom: 12px;
  font-size: 13px;
}
.cycle span {
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(61, 255, 197, 0.4);
  color: var(--accent);
  animation: rise 0.45s both;
}
.cycle i {
  color: var(--text-dim);
  font-style: normal;
}
.nav {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 6px;
}
.btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* card transition */
.card-enter-active,
.card-leave-active {
  transition: opacity 0.35s, transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), filter 0.35s;
}
.card-enter-from {
  opacity: 0;
  transform: translateY(24px) scale(0.97);
  filter: blur(6px);
}
.card-leave-to {
  opacity: 0;
  transform: translateY(-12px) scale(0.98);
  filter: blur(6px);
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
@keyframes grow {
  from {
    transform: scaleX(0);
  }
}
@keyframes pop {
  from {
    opacity: 0;
    transform: scale(0.4);
  }
}
@keyframes pulse {
  50% {
    box-shadow: 0 0 18px rgba(255, 140, 60, 0.45);
  }
}
@keyframes tour-in {
  from {
    opacity: 0;
    transform: scale(1.02);
  }
}

@media (max-width: 1100px) {
  .body {
    grid-template-columns: minmax(200px, 260px) 1fr;
    grid-template-rows: auto 1fr;
    grid-template-areas: 'side stage' 'card stage';
  }
  .card {
    align-self: start;
  }
}
@media (max-width: 760px) {
  .body {
    grid-template-columns: 1fr;
    grid-template-rows: auto;
    grid-template-areas: 'side' 'card' 'stage';
    overflow: auto;
  }
  .side {
    max-width: 220px;
    justify-self: center;
  }
  .stage {
    min-height: 420px;
  }
}
</style>
