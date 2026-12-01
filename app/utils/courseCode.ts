/**
 * Helpers for showing real source files in the course: cut out a part of a file and colour it.
 * (Framework-free, so the tests can check that every snippet the course shows still exists.)
 */

/** A part of a source file to show: from the line containing `from` to the line containing `to`. */
export interface CodeRef {
  /** Path shown above the snippet, e.g. 'layers/neural/app/composables/useDenseLayer.ts'. */
  file: string
  /** The whole file (imported with ?raw). */
  source: string
  from?: string
  to?: string
}

/** A marker matches a line that contains it, or (starting with ^) a line that starts with the rest. */
const matches = (line: string, marker: string) => (marker.startsWith('^') ? line.startsWith(marker.slice(1)) : line.includes(marker))

/** The lines between the line containing `from` and the first line after it containing `to` (inclusive). */
export function extractLines(source: string, from?: string, to?: string): { lines: string[], firstLine: number, found: boolean } {
  const all = source.split('\n')
  let start = 0
  let end = all.length - 1
  let found = true
  if (from) {
    start = all.findIndex(line => matches(line, from))
    if (start === -1) {
      start = 0
      found = false
    }
  }
  if (to) {
    const offset = all.slice(start).findIndex(line => matches(line, to))
    if (offset === -1) found = false
    else end = start + offset
  }
  // drop the common indentation, so a snippet from inside a function starts at the left
  const lines = all.slice(start, end + 1)
  const indent = Math.min(...lines.filter(l => l.trim()).map(l => l.length - l.trimStart().length))
  return { lines: lines.map(l => l.slice(Number.isFinite(indent) ? indent : 0)), firstLine: start + 1, found }
}

const KEYWORDS = 'const|let|var|function|return|for|of|in|if|else|export|import|from|type|interface|new|while|as|true|false|null|undefined|typeof|readonly|get'
const TOKENS = new RegExp(
  [
    String.raw`(\/\/.*$|\/\*.*?\*\/)`, // 1 comment
    String.raw`('(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60)`, // 2 string
    String.raw`\b(${KEYWORDS})\b`, // 3 keyword
    String.raw`\b(\d+(?:\.\d+)?(?:e-?\d+)?)\b`, // 4 number
    String.raw`\b(use[A-Z]\w*)\b`, // 5 composable
  ].join('|'),
  'g',
)

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const span = (cls: string, text: string) => `<span class="${cls}">${text}</span>`

function highlightLine(line: string): string {
  let html = ''
  let last = 0
  for (const match of line.matchAll(TOKENS)) {
    const [text, comment, str, keyword, num, composable] = match
    html += escape(line.slice(last, match.index))
    const cls = comment ? 'c' : str ? 's' : keyword ? 'k' : num ? 'n' : composable ? 'f' : ''
    html += span(cls, escape(text))
    last = match.index! + text.length
  }
  return html + escape(line.slice(last))
}

/** Syntax-colour TypeScript, line by line (keeps track of multi-line comments). Returns HTML per line. */
export function highlightTs(lines: string[]): string[] {
  let inComment = false
  return lines.map((line) => {
    let html = ''
    let rest = line
    if (inComment) {
      const end = rest.indexOf('*/')
      if (end === -1) return span('c', escape(rest))
      html += span('c', escape(rest.slice(0, end + 2)))
      rest = rest.slice(end + 2)
      inComment = false
    }
    const start = rest.indexOf('/*')
    if (start !== -1 && rest.indexOf('*/', start) === -1 && !rest.slice(0, start).includes('//')) {
      inComment = true
      return html + highlightLine(rest.slice(0, start)) + span('c', escape(rest.slice(start)))
    }
    return html + highlightLine(rest)
  })
}
