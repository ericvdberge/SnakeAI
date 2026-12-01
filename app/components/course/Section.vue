<script setup lang="ts">
/** A part of a lesson: theory, code, replay or lab, each with its own colour tag. */
defineProps<{
  kind: 'theory' | 'code' | 'replay' | 'lab'
  title: string
}>()

const LABELS = { theory: 'Theory', code: 'In the code', replay: 'In the replay', lab: 'Try it' }
</script>

<template>
  <section class="section" :class="kind">
    <p class="tag">{{ LABELS[kind] }}</p>
    <h2>{{ title }}</h2>
    <slot />
  </section>
</template>

<style scoped>
.section {
  margin: 40px 0 0;
}
.tag {
  display: inline-block;
  margin: 0 0 6px;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.theory .tag {
  color: #9fe9ff;
  background: rgba(25, 168, 255, 0.12);
}
.code .tag {
  color: #ff9df8;
  background: rgba(255, 61, 242, 0.1);
}
.replay .tag {
  color: var(--gold);
  background: rgba(255, 211, 107, 0.1);
}
.lab .tag {
  color: var(--accent);
  background: rgba(61, 255, 197, 0.1);
}
h2 {
  margin: 0 0 12px;
  font-size: 24px;
  line-height: 1.25;
}
</style>
