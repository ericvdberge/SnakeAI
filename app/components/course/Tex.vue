<script setup lang="ts">
import katex from 'katex'

/** A formula, written in LaTeX and drawn with KaTeX. Use `block` for a centred formula on its own line. */
const props = defineProps<{
  expr: string
  block?: boolean
}>()

const html = computed(() => katex.renderToString(props.expr, {
  displayMode: props.block,
  throwOnError: false,
  strict: false,
}))
</script>

<template>
  <div v-if="block" class="tex-block" v-html="html" />
  <span v-else class="tex" v-html="html" />
</template>

<style scoped>
.tex-block {
  margin: 14px 0;
  padding: 10px 14px;
  overflow-x: auto;
  overflow-y: hidden;
  border-radius: 12px;
  background: rgba(25, 168, 255, 0.05);
  border: 1px solid rgba(25, 168, 255, 0.15);
  font-size: 1.08em;
}
.tex :deep(.katex) {
  font-size: 1.06em;
}
</style>
