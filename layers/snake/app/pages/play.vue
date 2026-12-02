<script setup lang="ts">
useHead({ title: 'Play · SnakeAI' })

const { view, running, best, stepsPerSecond, start, pause, restart, onTouchStart, onTouchEnd } = usePlayableSnake()
/** Like a developer mode: draw what the AI's sensors would see. */
const showSensors = ref(false)

const status = computed(() => {
  if (running.value) return 'Arrow keys / WASD to steer · Space to pause'
  if (!view.value.alive) return view.value.deathCause === 'won' ? 'You filled the board!' : `Game over (${view.value.deathCause}) · press an arrow key`
  return 'Press an arrow key or Start'
})
</script>

<template>
  <section class="play">
    <header>
      <h1>Play it yourself</h1>
      <p>Same game, same rules the agent trains on. Can you beat it?</p>
    </header>

    <div class="board" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
      <SnakeBoard :view="view" :sensors="showSensors" />
    </div>

    <div class="stats">
      <div><span>Score</span><strong>{{ view.score }}</strong></div>
      <div><span>Best</span><strong>{{ best }}</strong></div>
      <div><span>Length</span><strong>{{ view.snake.length }}</strong></div>
    </div>

    <p class="status">{{ status }}</p>

    <div class="controls">
      <button v-if="!running" type="button" @click="start">Start</button>
      <button v-else type="button" @click="pause">Pause</button>
      <button type="button" class="ghost" @click="restart">Restart</button>
      <label>
        <input v-model="showSensors" type="checkbox">
        Show sensors
      </label>
      <label>
        Speed
        <input v-model.number="stepsPerSecond" type="range" min="4" max="25">
      </label>
    </div>
  </section>
</template>

<style scoped>
.play {
  max-width: 520px;
  margin: 0 auto;
  padding: 24px 16px 48px;
  display: grid;
  gap: 16px;
}
h1 {
  margin: 0;
  font-size: 28px;
}
header p {
  margin: 4px 0 0;
  color: var(--text-dim, #8b95b8);
}
.board {
  touch-action: none;
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.stats div {
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--panel, rgba(14, 20, 40, 0.7));
  border: 1px solid var(--border, rgba(120, 160, 255, 0.16));
}
.stats span {
  display: block;
  font-size: 12px;
  color: var(--text-dim, #8b95b8);
}
.stats strong {
  font-family: var(--mono, monospace);
  font-size: 22px;
}
.status {
  margin: 0;
  color: var(--text-dim, #8b95b8);
  font-size: 14px;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}
button {
  font: inherit;
  padding: 8px 18px;
  border-radius: 10px;
  border: 1px solid rgba(61, 255, 197, 0.5);
  background: rgba(61, 255, 197, 0.14);
  color: inherit;
  cursor: pointer;
}
button.ghost {
  background: transparent;
  border-color: var(--border, rgba(120, 160, 255, 0.25));
}
label {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 14px;
  color: var(--text-dim, #8b95b8);
}
</style>
