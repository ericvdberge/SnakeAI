<script setup lang="ts">
/**
 * Lab: the Bellman target for the selected snake move, and the real discounted return of the rest
 * of the game, side by side with what the network predicted. Change γ and see all three move.
 */
const { run, index, explanation } = useCourseReplay()
const gamma = ref(0.9)

/** The rewards from this move to the end of the game. */
const rewards = computed(() => run.value?.steps.slice(index.value).map(s => s.reward) ?? [])
/** G = r₀ + γ r₁ + γ² r₂ + … : what actually happened, discounted. */
const discountedReturn = computed(() => rewards.value.reduce((sum, r, k) => sum + gamma.value ** k * r, 0))
const target = computed(() => {
  const e = explanation.value
  if (!e) return 0
  return e.reward + (e.nextBest === null ? 0 : gamma.value * e.nextBest)
})
const firstTerms = computed(() => rewards.value.slice(0, 4).map((r, k) => (k === 0 ? `${r}` : String.raw`${gamma.value.toFixed(2)}^{${k}}(${r})`)).join(' + '))
</script>

<template>
  <div v-if="explanation" class="lab">
    <label>discount γ <b>{{ gamma.toFixed(2) }}</b><input v-model.number="gamma" type="range" min="0" max="0.99" step="0.01"></label>
    <div class="cards">
      <div class="value">
        <span>the network's guess</span>
        <b>{{ explanation.guess.toFixed(2) }}</b>
        <small>Q(s, {{ explanation.actionLabel }}) from the forward pass</small>
      </div>
      <div class="value gold">
        <span>Bellman target</span>
        <b>{{ target.toFixed(2) }}</b>
        <small>r + γ · maxₐ′ Q(s′, a′): one real step, then trust the network</small>
      </div>
      <div class="value green">
        <span>what really happened</span>
        <b>{{ discountedReturn.toFixed(2) }}</b>
        <small>Σ γᵏ rₖ over the remaining {{ rewards.length }} moves of the game</small>
      </div>
    </div>
    <CourseTex :expr="String.raw`G = ${firstTerms}${rewards.length > 4 ? String.raw` + \dots` : ''} = ${discountedReturn.toFixed(2)}`" block />
    <p class="note">
      The Bellman target only needs <em>one</em> real step, so the agent can learn after every move instead of waiting for the game to end.
      With γ = 0 all three only care about the next reward; close to 1, the apples further away count almost as much.
    </p>
  </div>
  <div v-else class="lab"><p>Train a snake first (see "In the replay" above) to fill this lab with real numbers.</p></div>
</template>

<style scoped>
label {
  display: grid;
  gap: 4px;
  max-width: 360px;
}
b {
  font-family: var(--mono);
  color: var(--text);
}
.cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 14px 0 6px;
}
.value {
  display: grid;
  gap: 4px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: rgba(0, 0, 0, 0.25);
}
.value span {
  font-size: 12px;
  color: var(--text-dim);
}
.value b {
  font-size: 26px;
}
.value small {
  font-size: 12px;
  color: var(--text-dim);
  line-height: 1.4;
}
.value.gold b {
  color: var(--gold);
}
.value.green b {
  color: var(--accent);
}
.note {
  font-size: 13px !important;
  color: var(--text-dim) !important;
}
@media (max-width: 700px) {
  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
