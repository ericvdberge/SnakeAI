<script setup lang="ts">
import type { FormulaDecoder } from '../../course/decoder'

/**
 * A formula on its own line, with a "Decode" button that explains it in plain words,
 * symbol by symbol, as code, and with a worked example.
 */
const props = defineProps<{
  expr: string
  decode?: FormulaDecoder
}>()

const settings = useCourseSettings()
const opened = ref<boolean | null>(null) // null = follow the "explain every formula" setting
const open = computed(() => opened.value ?? settings.explainAll)
watch(() => settings.explainAll, () => (opened.value = null))

const codeLines = computed(() => (props.decode?.code ? highlightTs(props.decode.code.split('\n')) : []))
</script>

<template>
  <div class="formula" :class="{ open }">
    <div class="row">
      <CourseTex :expr="expr" block class="tex" />
      <button
        v-if="decode"
        type="button"
        class="decode-btn"
        :aria-expanded="open"
        @click="opened = !open"
      >
        {{ open ? 'Hide' : 'Decode' }}
      </button>
    </div>
    <div v-if="decode && open" class="decoder">
      <div class="part">
        <p class="label">In plain words</p>
        <p class="words">{{ decode.words }}</p>
      </div>
      <div v-if="decode.symbols?.length" class="part">
        <p class="label">Symbol by symbol</p>
        <table class="symbols">
          <tbody>
            <tr v-for="[symbol, meaning, inCode] in decode.symbols" :key="symbol">
              <td class="sym"><CourseTex :expr="symbol" /></td>
              <td>{{ meaning }}</td>
              <td class="in-code"><code v-if="inCode">{{ inCode }}</code></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="decode.code" class="part">
        <p class="label">As code</p>
        <pre class="code"><code><span v-for="(line, i) in codeLines" :key="i" class="line" v-html="line || ' '" /></code></pre>
      </div>
      <div v-if="decode.example?.length" class="part">
        <p class="label">Example with small numbers</p>
        <ol class="example">
          <li v-for="(step, i) in decode.example" :key="i">{{ step }}</li>
        </ol>
      </div>
    </div>
  </div>
</template>

<style scoped>
.formula {
  margin: 14px 0;
}
.row {
  position: relative;
}
.row .tex {
  margin: 0;
}
.decode-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 211, 107, 0.45);
  background: rgba(255, 211, 107, 0.08);
  color: var(--gold);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.decode-btn:hover {
  background: rgba(255, 211, 107, 0.18);
}
.decode-btn:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 2px;
}
.open .row :deep(.tex-block) {
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
  border-color: rgba(255, 211, 107, 0.35);
}
.decoder {
  display: grid;
  gap: 14px;
  padding: 14px 16px 16px;
  border: 1px solid rgba(255, 211, 107, 0.35);
  border-top: none;
  border-radius: 0 0 12px 12px;
  background: rgba(255, 211, 107, 0.04);
  animation: unfold 0.25s ease-out;
}
.label {
  margin: 0 0 4px !important;
  font-size: 11px !important;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--gold) !important;
}
.words {
  margin: 0 !important;
}
.symbols {
  width: 100%;
  margin: 0 !important;
  border-collapse: collapse;
  display: table !important;
}
.symbols td {
  padding: 5px 8px;
  border-bottom: 1px solid rgba(255, 211, 107, 0.12);
  font-size: 14.5px;
  color: #cdd6f4;
  vertical-align: middle;
}
.symbols .sym {
  width: 1%;
  white-space: nowrap;
  text-align: center;
}
.symbols .in-code {
  width: 1%;
  white-space: nowrap;
}
.code {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: #060a18;
  border: 1px solid rgba(120, 160, 255, 0.15);
  overflow-x: auto;
  font-family: var(--mono);
  font-size: 13px;
  line-height: 1.6;
  font-variant-ligatures: none;
}
.code .line {
  display: block;
  white-space: pre;
  color: #d8def5;
}
.code :deep(.c) { color: #6f7fa8; font-style: italic; }
.code :deep(.s) { color: #9ee6a8; }
.code :deep(.k) { color: #ff8fd8; }
.code :deep(.n) { color: #ffc07a; }
.code :deep(.f) { color: #6fd8ff; }
.example {
  margin: 0 !important;
  padding-left: 20px !important;
}
.example li {
  font-family: var(--mono);
  font-size: 13.5px !important;
  line-height: 1.7 !important;
}
@keyframes unfold {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}
@media (max-width: 600px) {
  .decode-btn {
    position: static;
    margin-top: 6px;
  }
  .symbols .in-code {
    white-space: normal;
  }
}
</style>
