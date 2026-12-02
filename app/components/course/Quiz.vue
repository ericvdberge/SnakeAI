<script setup lang="ts">
import type { QuizQuestion } from '../../course/syllabus'

/** Check-yourself questions. Emits `passed` once every question has been answered correctly. */
const props = defineProps<{ questions: QuizQuestion[] }>()
const emit = defineEmits<{ passed: [] }>()

/** The option picked for each question (null = not answered yet). */
const picked = ref<(number | null)[]>(props.questions.map(() => null))
/** Hints the learner asked for (a wrong answer shows the hint as well). */
const hintShown = ref<boolean[]>(props.questions.map(() => false))
watch(() => props.questions, (qs) => {
  picked.value = qs.map(() => null)
  hintShown.value = qs.map(() => false)
})

const correctCount = computed(() => picked.value.filter((p, i) => p === props.questions[i]!.answer).length)
const allCorrect = computed(() => correctCount.value === props.questions.length)
watch(allCorrect, (ok) => {
  if (ok) emit('passed')
})

function pick(question: number, option: number) {
  if (picked.value[question] === props.questions[question]!.answer) return // already right
  picked.value[question] = option
}
</script>

<template>
  <div class="quiz">
    <div v-for="(q, qi) in questions" :key="qi" class="question">
      <p class="q"><span>{{ qi + 1 }}</span>{{ q.question }}</p>
      <div class="options">
        <button
          v-for="(option, oi) in q.options"
          :key="oi"
          type="button"
          :class="{
            right: picked[qi] === oi && oi === q.answer,
            wrong: picked[qi] === oi && oi !== q.answer,
          }"
          :disabled="picked[qi] === q.answer && oi !== q.answer"
          @click="pick(qi, oi)"
        >
          {{ option }}
        </button>
      </div>
      <Transition name="fade">
        <p v-if="picked[qi] !== null" class="feedback" :class="{ ok: picked[qi] === q.answer }">
          <strong>{{ picked[qi] === q.answer ? 'Right.' : 'Not quite, try again.' }}</strong>
          <template v-if="picked[qi] === q.answer"> {{ q.explanation }}</template>
        </p>
      </Transition>
      <p v-if="picked[qi] !== q.answer && (hintShown[qi] || picked[qi] !== null)" class="hint">
        <strong>How to work it out:</strong> {{ q.hint }}
      </p>
      <button v-else-if="picked[qi] !== q.answer" type="button" class="hint-btn" @click="hintShown[qi] = true">Show a hint</button>
    </div>
    <p class="score" :class="{ done: allCorrect }">
      {{ correctCount }} / {{ questions.length }} correct{{ allCorrect ? ' · lesson complete!' : '' }}
    </p>
  </div>
</template>

<style scoped>
.quiz {
  display: grid;
  gap: 18px;
}
.q {
  display: flex;
  gap: 10px;
  margin: 0 0 10px;
  font-weight: 500;
  line-height: 1.5;
}
.q span {
  flex: none;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  font-family: var(--mono);
  font-size: 12px;
  color: #03050c;
  background: var(--accent);
}
.options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px;
}
.options button {
  text-align: left;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.02);
  color: var(--text);
  font: inherit;
  font-size: 14px;
  line-height: 1.4;
  cursor: pointer;
  transition: border-color 0.2s, background 0.2s;
}
.options button:hover:not(:disabled) {
  border-color: rgba(120, 160, 255, 0.45);
}
.options button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.options button:disabled {
  opacity: 0.4;
  cursor: default;
}
.options button.right {
  border-color: rgba(61, 255, 197, 0.7);
  background: rgba(61, 255, 197, 0.12);
}
.options button.wrong {
  border-color: rgba(255, 77, 122, 0.7);
  background: rgba(255, 77, 122, 0.1);
  animation: shake 0.35s;
}
.feedback {
  margin: 10px 0 0;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.5;
  color: #ffb3c4;
  background: rgba(255, 77, 122, 0.06);
}
.feedback.ok {
  color: #c4f5e2;
  background: rgba(61, 255, 197, 0.06);
}
.hint {
  margin: 8px 0 0;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.55;
  color: #f3e3b5;
  background: rgba(255, 211, 107, 0.07);
  border: 1px solid rgba(255, 211, 107, 0.25);
}
.hint strong {
  color: var(--gold);
}
.hint-btn {
  margin-top: 8px;
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 211, 107, 0.4);
  background: transparent;
  color: var(--gold);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.score {
  margin: 0;
  font-family: var(--mono);
  color: var(--text-dim);
}
.score.done {
  color: var(--accent);
}
.fade-enter-active {
  transition: opacity 0.3s;
}
.fade-enter-from {
  opacity: 0;
}
@keyframes shake {
  25% {
    transform: translateX(-4px);
  }
  75% {
    transform: translateX(4px);
  }
}
</style>
