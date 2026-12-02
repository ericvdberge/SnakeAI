<script setup lang="ts">
import type { SceneFocus } from '../../../layers/neural/app/composables/useNetworkScene'

/**
 * The snake's best game inside a lesson: the board, the 3D network focused on what the lesson is about,
 * and controls to pick another move. Every lesson shares the same selected move (useCourseReplay).
 */
const props = withDefaults(defineProps<{
  focus?: SceneFocus | null
  /** Show the weights after one learning step on this move (changed weights flash). */
  after?: boolean
  /** Show the board after the move instead of before it. */
  boardAfter?: boolean
  height?: number
}>(), { focus: null, after: false, boardAfter: false, height: 380 })

const { run, index, explanation, setMove, nextApple, quickTrain, quickTraining, training } = useCourseReplay()

const sceneData = computed(() => {
  const r = run.value
  const e = explanation.value
  if (!r || !e) return null
  const weights = props.after ? e.weightsAfter : r.weights
  return {
    weights: weights.map(w => Float32Array.from(w.flat())),
    activations: e.activations.map(a => Float32Array.from(a)),
    action: e.action,
  }
})

const view = computed(() => {
  const r = run.value
  if (!r) return null
  if (!props.boardAfter) return r.steps[index.value]!.view
  return r.steps[index.value + 1]?.view ?? r.finalView
})

const best = computed(() => training.bestRun.value?.score ?? 0)
const rewardText = computed(() => {
  const r = explanation.value?.reward ?? 0
  return r >= 10 ? '+10 apple' : r <= -10 ? '−10 crash' : r > 0 ? '+0.1 closer' : '−0.15 further'
})
</script>

<template>
  <div class="replay">
    <template v-if="run && explanation">
      <div class="stage" :style="{ height: `${height}px` }">
        <div class="board">
          <SnakeBoard :view="view" sensors />
          <p class="caption">{{ boardAfter ? 'after' : 'before' }} move {{ index + 1 }} · score {{ view?.score }}</p>
        </div>
        <div class="network">
          <NetworkScene
            :sizes="run.sizes"
            :observation-labels="run.observationLabels"
            :action-labels="run.actionLabels"
            :data="sceneData"
            :q-values="explanation.qValues"
            :focus="focus"
            :spotlight="!!focus"
            centered
          />
        </div>
      </div>
      <div class="controls">
        <button type="button" class="btn" aria-label="Previous move" @click="setMove(index - 1)">‹</button>
        <input
          type="range"
          min="0"
          :max="run.steps.length - 1"
          :value="index"
          aria-label="Move"
          @input="setMove(Number(($event.target as HTMLInputElement).value))"
        >
        <button type="button" class="btn" aria-label="Next move" @click="setMove(index + 1)">›</button>
        <span class="info">
          move <b>{{ index + 1 }}</b>/{{ run.steps.length }} ·
          <b :class="{ gold: true }">{{ explanation.actionLabel }}</b> ·
          <span :class="{ good: explanation.reward > 0, bad: explanation.reward < 0 }">{{ rewardText }}</span>
        </span>
        <button type="button" class="btn" @click="nextApple">Next apple</button>
      </div>
    </template>

    <div v-else class="empty">
      <p><strong>This lesson uses the snake's best game.</strong> There isn't one yet: let a snake learn for a few seconds.</p>
      <button type="button" class="btn primary" :disabled="quickTraining" @click="quickTrain">
        {{ quickTraining ? `Training… best score so far ${best}` : 'Train a snake (about 20 seconds)' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.replay {
  margin: 16px 0;
  border-radius: 16px;
  border: 1px solid var(--border);
  background: #04060f;
  overflow: hidden;
}
.stage {
  display: grid;
  grid-template-columns: minmax(180px, 260px) 1fr;
}
.board {
  padding: 12px;
  border-right: 1px solid var(--border);
}
.caption {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--text-dim);
}
.network {
  position: relative;
  min-width: 0;
}
.controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border-top: 1px solid var(--border);
  background: rgba(12, 18, 38, 0.6);
}
.controls input {
  flex: 1;
  min-width: 120px;
  accent-color: var(--accent);
}
.controls .btn {
  padding: 4px 12px;
}
.info {
  font-size: 13px;
  color: var(--text-dim);
}
.info b {
  color: var(--text);
  font-family: var(--mono);
}
.gold {
  color: var(--gold) !important;
}
.good {
  color: var(--accent);
}
.bad {
  color: var(--danger);
}
.empty {
  padding: 28px 20px;
  text-align: center;
}
.empty p {
  margin: 0 0 14px;
  color: var(--text-dim);
}
@media (max-width: 700px) {
  .stage {
    grid-template-columns: 1fr;
    height: auto !important;
  }
  .board {
    max-width: 240px;
    justify-self: center;
    border-right: none;
  }
  .network {
    height: 340px;
  }
}
</style>
