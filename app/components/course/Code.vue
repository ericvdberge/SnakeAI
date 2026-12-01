<script setup lang="ts">
import { CODE, type CodeName } from '../../course/code'

/** A snippet of the real source code (see app/course/code.ts), with line numbers and highlighted lines. */
const props = defineProps<{
  name: CodeName
  /** Lines containing any of these strings get highlighted. */
  highlight?: string[]
  caption?: string
}>()

const ref_ = computed(() => CODE[props.name])
const part = computed(() => extractLines(ref_.value.source, ref_.value.from, ref_.value.to))
const html = computed(() => highlightTs(part.value.lines))
const isHighlighted = (line: string) => props.highlight?.some(h => line.includes(h)) ?? false
</script>

<template>
  <figure class="code">
    <figcaption>
      <span class="file">{{ ref_.file }}</span>
      <span class="lines">lines {{ part.firstLine }}–{{ part.firstLine + part.lines.length - 1 }}</span>
    </figcaption>
    <pre><code><span
      v-for="(line, i) in html"
      :key="i"
      class="line"
      :class="{ hl: isHighlighted(part.lines[i]!) }"
    ><span class="no">{{ part.firstLine + i }}</span><span class="src" v-html="line || ' '" /></span></code></pre>
    <p v-if="caption" class="caption">{{ caption }}</p>
  </figure>
</template>

<style scoped>
.code {
  margin: 16px 0;
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid rgba(120, 160, 255, 0.18);
  background: #060a18;
}
figcaption {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 14px;
  font-family: var(--mono);
  font-size: 12px;
  color: var(--text-dim);
  background: rgba(120, 160, 255, 0.06);
  border-bottom: 1px solid rgba(120, 160, 255, 0.12);
}
.file {
  color: #9fb4ff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lines {
  white-space: nowrap;
}
pre {
  margin: 0;
  padding: 10px 0;
  overflow-x: auto;
  font-family: var(--mono);
  font-size: 12.5px;
  line-height: 1.6;
  /* show => and >= as typed, not as ⇒ and ≥ ligatures (they'd look like maths) */
  font-variant-ligatures: none;
  font-feature-settings: 'liga' 0, 'calt' 0;
}
code {
  display: block;
  min-width: max-content;
}
.line {
  display: block;
  padding-right: 16px;
}
.line.hl {
  background: rgba(255, 211, 107, 0.1);
  box-shadow: inset 3px 0 0 var(--gold);
}
.no {
  display: inline-block;
  width: 44px;
  padding-right: 12px;
  text-align: right;
  color: rgba(139, 149, 184, 0.45);
  user-select: none;
}
.src {
  white-space: pre;
  color: #d8def5;
}
.src :deep(.c) {
  color: #6f7fa8;
  font-style: italic;
}
.src :deep(.s) {
  color: #9ee6a8;
}
.src :deep(.k) {
  color: #ff8fd8;
}
.src :deep(.n) {
  color: #ffc07a;
}
.src :deep(.f) {
  color: #6fd8ff;
}
.caption {
  margin: 0;
  padding: 8px 14px 10px;
  font-size: 13px;
  color: var(--text-dim);
  border-top: 1px solid rgba(120, 160, 255, 0.1);
}
</style>
