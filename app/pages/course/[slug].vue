<script setup lang="ts">
import { COURSE, LESSONS, lessonBySlug } from '../../course/syllabus'

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const lesson = computed(() => lessonBySlug(slug.value))
const position = computed(() => LESSONS.findIndex(l => l.slug === slug.value))
const previous = computed(() => LESSONS[position.value - 1])
const next = computed(() => LESSONS[position.value + 1])
const part = computed(() => COURSE.find(m => m.lessons.some(l => l.slug === slug.value)))

useHead(() => ({ title: `${lesson.value?.title ?? 'Course'} · SnakeAI course` }))

/** Each lesson's text and labs live in their own component, loaded when needed. */
const BODIES: Record<string, ReturnType<typeof defineAsyncComponent>> = {
  math: defineAsyncComponent(() => import('../../components/course/lesson/MathPrimer.vue')),
  neuron: defineAsyncComponent(() => import('../../components/course/lesson/Neuron.vue')),
  activations: defineAsyncComponent(() => import('../../components/course/lesson/Activations.vue')),
  forward: defineAsyncComponent(() => import('../../components/course/lesson/Forward.vue')),
  loss: defineAsyncComponent(() => import('../../components/course/lesson/Loss.vue')),
  gradients: defineAsyncComponent(() => import('../../components/course/lesson/Gradients.vue')),
  backprop: defineAsyncComponent(() => import('../../components/course/lesson/Backprop.vue')),
  descent: defineAsyncComponent(() => import('../../components/course/lesson/Descent.vue')),
  training: defineAsyncComponent(() => import('../../components/course/lesson/Training.vue')),
  qlearning: defineAsyncComponent(() => import('../../components/course/lesson/QLearning.vue')),
  dqn: defineAsyncComponent(() => import('../../components/course/lesson/Dqn.vue')),
}
const body = computed(() => BODIES[slug.value])

const settings = useCourseSettings()
const progress = useCourseProgress()
const finishedCount = computed(() => progress.done.value.length)

watch(slug, () => window.scrollTo({ top: 0 }))
</script>

<template>
  <div class="course">
    <aside class="syllabus">
      <NuxtLink to="/course" class="back">← Course overview</NuxtLink>
      <div class="meter" :aria-label="`${finishedCount} of ${LESSONS.length} lessons done`">
        <i :style="{ width: `${(finishedCount / LESSONS.length) * 100}%` }" />
      </div>
      <p class="meter-text">{{ finishedCount }} / {{ LESSONS.length }} lessons done</p>
      <nav v-for="m in COURSE" :key="m.title">
        <p class="part">{{ m.title }}</p>
        <NuxtLink
          v-for="l in m.lessons"
          :key="l.slug"
          :to="`/course/${l.slug}`"
          :class="{ current: l.slug === slug, done: progress.isDone(l.slug) }"
        >
          <span class="mark" aria-hidden="true">{{ progress.isDone(l.slug) ? '✓' : LESSONS.indexOf(l) + 1 }}</span>
          {{ l.title }}
        </NuxtLink>
      </nav>
    </aside>

    <article v-if="lesson" class="lesson">
      <header class="lesson-head">
        <p class="eyebrow">{{ part?.title }} · lesson {{ position + 1 }} of {{ LESSONS.length }} · {{ lesson.minutes }} min</p>
        <h1>{{ lesson.title }}</h1>
        <p class="summary">{{ lesson.summary }}</p>
        <label class="explain-all">
          <input v-model="settings.explainAll" type="checkbox">
          <span>
            <strong>Explain every formula</strong>: open the plain-words decoder under each formula. Each one also has its own <em>Decode</em> button.
            <template v-if="slug !== 'math'">Stuck on a symbol? Look it up in the <NuxtLink to="/course/math" @click.stop>symbol dictionary</NuxtLink>.</template>
          </span>
        </label>
        <div class="objectives">
          <p>After this lesson you can:</p>
          <ul>
            <li v-for="o in lesson.objectives" :key="o">{{ o }}</li>
          </ul>
        </div>
      </header>

      <div class="lesson-body">
        <component :is="body" />
      </div>

      <section class="check">
        <p class="tag">Check yourself</p>
        <h2>Quiz</h2>
        <CourseQuiz :key="slug" :questions="lesson.quiz" @passed="progress.markDone(slug)" />
      </section>

      <footer class="lesson-nav">
        <NuxtLink v-if="previous" :to="`/course/${previous.slug}`" class="btn">← {{ previous.title }}</NuxtLink>
        <span v-else />
        <button
          type="button"
          class="btn"
          :class="{ active: progress.isDone(slug) }"
          @click="progress.isDone(slug) ? progress.markUndone(slug) : progress.markDone(slug)"
        >
          {{ progress.isDone(slug) ? '✓ Done' : 'Mark as done' }}
        </button>
        <NuxtLink v-if="next" :to="`/course/${next.slug}`" class="btn primary">{{ next.title }} →</NuxtLink>
        <NuxtLink v-else to="/course" class="btn primary">Finish the course →</NuxtLink>
      </footer>
    </article>

    <article v-else class="lesson">
      <h1>Lesson not found</h1>
      <NuxtLink to="/course" class="btn">Back to the course</NuxtLink>
    </article>
  </div>
</template>

<style scoped>
.course {
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px;
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: 40px;
  align-items: start;
}
.syllabus {
  position: sticky;
  top: 80px;
  max-height: calc(100vh - 100px);
  overflow: auto;
  padding-right: 6px;
}
.back {
  display: inline-block;
  margin-bottom: 14px;
  font-size: 13px;
  color: var(--text-dim);
  text-decoration: none;
}
.meter {
  height: 6px;
  border-radius: 3px;
  background: rgba(120, 160, 255, 0.12);
  overflow: hidden;
}
.meter i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--accent-2), var(--accent));
  transition: width 0.5s;
}
.meter-text {
  margin: 6px 0 16px;
  font-size: 12px;
  color: var(--text-dim);
}
.part {
  margin: 16px 0 6px;
  font-size: 11px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--text-dim);
}
nav a {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 8px;
  border-radius: 8px;
  font-size: 14px;
  color: var(--text-dim);
  text-decoration: none;
}
nav a:hover {
  color: var(--text);
  background: rgba(120, 160, 255, 0.06);
}
nav a.current {
  color: var(--text);
  background: rgba(61, 255, 197, 0.08);
}
.mark {
  flex: none;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-family: var(--mono);
  font-size: 11px;
  border: 1px solid var(--border);
}
nav a.done .mark {
  color: #03050c;
  background: var(--accent);
  border-color: var(--accent);
}
nav a.current .mark {
  border-color: var(--accent);
}

.lesson {
  min-width: 0;
  max-width: 900px;
}
.eyebrow {
  margin: 0;
  font-size: 12px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
}
h1 {
  margin: 8px 0 8px;
  font-size: clamp(30px, 4vw, 42px);
  line-height: 1.1;
}
.summary {
  margin: 0 0 18px;
  font-size: 18px;
  color: var(--text-dim);
}
.explain-all {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin: 0 0 14px;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid rgba(255, 211, 107, 0.35);
  background: rgba(255, 211, 107, 0.05);
  font-size: 14px;
  color: #cdd6f4;
  cursor: pointer;
}
.explain-all input {
  margin-top: 3px;
  accent-color: var(--gold);
}
.explain-all strong {
  color: var(--gold);
}
.explain-all a {
  color: var(--gold);
}
.objectives {
  padding: 14px 18px;
  border-radius: 14px;
  border: 1px solid rgba(61, 255, 197, 0.25);
  background: rgba(61, 255, 197, 0.04);
}
.objectives p {
  margin: 0 0 6px;
  font-weight: 600;
}
.objectives ul {
  margin: 0;
  padding-left: 20px;
  color: #c4cdeb;
  line-height: 1.7;
}
.check {
  margin-top: 48px;
}
.check .tag {
  display: inline-block;
  margin: 0 0 6px;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #b9a4ff;
  background: rgba(124, 140, 255, 0.14);
}
.check h2 {
  margin: 0 0 14px;
  font-size: 24px;
}
.lesson-nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin: 48px 0 24px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
}
.lesson-nav a {
  text-decoration: none;
}

@media (max-width: 900px) {
  .course {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
    padding: 16px;
  }
  .syllabus {
    position: static;
    max-height: none;
  }
  .syllabus nav {
    display: none;
  }
}
</style>
