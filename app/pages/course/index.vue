<script setup lang="ts">
import { COURSE, LESSONS } from '../../course/syllabus'

useHead({ title: 'Course · SnakeAI' })

const progress = useCourseProgress()
const nextLesson = computed(() => LESSONS.find(l => !progress.isDone(l.slug)) ?? LESSONS[0]!)
const totalMinutes = LESSONS.reduce((total, l) => total + l.minutes, 0)
</script>

<template>
  <div class="overview">
    <header class="hero">
      <p class="eyebrow">Course</p>
      <h1>Neural networks from scratch,<br>explained with a snake</h1>
      <p class="lead">
        Build up every piece of a neural network: neurons, layers, loss, backpropagation and gradient descent.
        Then use them to teach a snake to play. Every formula comes with the real code from this project,
        the real numbers from the snake's best game, and an interactive lab.
      </p>
      <div class="facts">
        <span><b>{{ LESSONS.length }}</b> lessons</span>
        <span><b>~{{ Math.round(totalMinutes / 60 * 10) / 10 }}</b> hours</span>
        <span><b>{{ LESSONS.reduce((n, l) => n + l.quiz.length, 0) }}</b> quiz questions</span>
        <span><b>{{ progress.done.value.length }}</b> done</span>
      </div>
      <NuxtLink :to="`/course/${nextLesson.slug}`" class="btn primary big">
        {{ progress.done.value.length ? 'Continue' : 'Start' }}: {{ nextLesson.title }} →
      </NuxtLink>
      <p class="prereq">
        You don't need to be good at maths: you need some JavaScript. Lesson 0 teaches you to read every formula as code, every formula has a
        <strong>Decode</strong> button that explains it in plain words, and every quiz question has a hint.
      </p>
    </header>

    <section v-for="(m, mi) in COURSE" :key="m.title" class="part">
      <h2>{{ m.title }}</h2>
      <div class="cards">
        <NuxtLink
          v-for="l in m.lessons"
          :key="l.slug"
          :to="`/course/${l.slug}`"
          class="card"
          :class="{ done: progress.isDone(l.slug) }"
          :style="{ '--d': `${mi * 120 + m.lessons.indexOf(l) * 60}ms` }"
        >
          <span class="no">{{ progress.isDone(l.slug) ? '✓' : LESSONS.indexOf(l) + 1 }}</span>
          <h3>{{ l.title }}</h3>
          <p>{{ l.summary }}</p>
          <span class="min">{{ l.minutes }} min</span>
        </NuxtLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.overview {
  max-width: 1100px;
  margin: 0 auto;
  padding: 32px 24px 64px;
}
.eyebrow {
  margin: 0;
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--accent);
}
h1 {
  margin: 8px 0 14px;
  font-size: clamp(32px, 5vw, 54px);
  line-height: 1.05;
  background: linear-gradient(90deg, #fff, #9fe9ff 50%, #ff9df8);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.lead {
  max-width: 760px;
  margin: 0 0 18px;
  font-size: 18px;
  line-height: 1.6;
  color: #c4cdeb;
}
.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  margin-bottom: 22px;
  color: var(--text-dim);
}
.facts b {
  font-family: var(--mono);
  color: var(--text);
  font-size: 18px;
}
.big {
  padding: 12px 22px;
  font-weight: 600;
  text-decoration: none;
}
.prereq {
  margin: 14px 0 0;
  font-size: 13px;
  color: var(--text-dim);
}
.part {
  margin-top: 44px;
}
.part h2 {
  font-size: 20px;
  margin: 0 0 14px;
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 14px;
}
.card {
  position: relative;
  padding: 18px;
  border-radius: 16px;
  border: 1px solid var(--border);
  background: var(--panel);
  text-decoration: none;
  transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s;
  animation: rise 0.5s both;
  animation-delay: var(--d);
}
.card:hover {
  transform: translateY(-3px);
  border-color: rgba(61, 255, 197, 0.45);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35), 0 0 24px rgba(61, 255, 197, 0.1);
}
.card.done {
  border-color: rgba(61, 255, 197, 0.35);
}
.no {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  font-family: var(--mono);
  font-weight: 600;
  color: #03050c;
  background: linear-gradient(135deg, var(--accent), var(--accent-2));
}
.card h3 {
  margin: 12px 0 6px;
  font-size: 18px;
}
.card p {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-dim);
}
.min {
  font-size: 12px;
  color: var(--text-dim);
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
}
</style>
