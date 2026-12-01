import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CODE } from '../app/course/code'
import { COURSE, LESSONS } from '../app/course/syllabus'
import { extractLines, highlightTs } from '../app/utils/courseCode'
import * as part1 from '../app/course/decoders/part1'
import * as part2 from '../app/course/decoders/part2'
import * as part3 from '../app/course/decoders/part3'

describe('course code snippets', () => {
  // If a refactor renames or removes a line a lesson points at, this fails instead of the lesson silently showing the wrong code.
  it.each(Object.entries(CODE))('%s still exists in its file', (_name, ref) => {
    const part = extractLines(ref.source, ref.from, ref.to)
    expect(part.found).toBe(true)
    expect(part.lines.length).toBeGreaterThan(1)
    expect(part.lines.length).toBeLessThan(60)
  })

  it('cuts out the lines between the markers and removes the shared indentation', () => {
    const part = extractLines('a\n  start\n    x = 1\n  end\nb', 'start', 'end')
    expect(part).toEqual({ lines: ['start', '  x = 1', 'end'], firstLine: 2, found: true })
  })

  it('colours code and escapes HTML', () => {
    const [line] = highlightTs(['const a = 1 // <b>'])
    expect(line).toContain('<span class="k">const</span>')
    expect(line).toContain('<span class="n">1</span>')
    expect(line).toContain('&lt;b&gt;')
    expect(highlightTs(['/** start', ' * middle', ' */ const x'])).toEqual([
      '<span class="c">/** start</span>',
      '<span class="c"> * middle</span>',
      '<span class="c"> */</span> <span class="k">const</span> x',
    ])
  })
})

describe('course syllabus', () => {
  it('has unique lesson slugs', () => {
    const slugs = LESSONS.map(l => l.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(COURSE.flatMap(m => m.lessons)).toHaveLength(LESSONS.length)
  })

  it.each(LESSONS)('$slug has objectives and a valid quiz', (lesson) => {
    expect(lesson.objectives.length).toBeGreaterThan(0)
    expect(lesson.quiz.length).toBeGreaterThanOrEqual(3)
    for (const q of lesson.quiz) {
      expect(q.answer).toBeGreaterThanOrEqual(0)
      expect(q.answer).toBeLessThan(q.options.length)
      expect(new Set(q.options).size).toBe(q.options.length)
      expect(q.explanation.length).toBeGreaterThan(10)
      expect(q.hint.length).toBeGreaterThan(10)
    }
  })
})

describe('formula decoders', () => {
  const PARTS: Record<string, Record<string, Record<string, { words: string, symbols?: unknown[][] }>>> = { part1, part2, part3 }
  const dir = 'app/components/course/lesson'
  const lessons = readdirSync(dir).filter(f => f.endsWith('.vue'))

  it.each(lessons)('%s: every formula has a decoder that exists', (file) => {
    const source = readFileSync(`${dir}/${file}`, 'utf8')
    // no formula from the lesson's T list is shown without a Decode button
    expect(source).not.toMatch(/<CourseTex :expr="T\.\w+" block/)
    const used = [...source.matchAll(/:decode="D\.(\w+)"/g)].map(m => m[1]!)
    if (!used.length) return
    const [, name, part] = source.match(/import \{ (\w+) as D \} from '..\/..\/..\/course\/decoders\/(part\d)'/)!
    const decoders = PARTS[part!]![name!]!
    for (const key of used) {
      const d = decoders[key]
      expect(d, `${file}: D.${key}`).toBeDefined()
      expect(d!.words.length).toBeGreaterThan(20)
      for (const symbol of d!.symbols ?? []) expect(symbol.length).toBeGreaterThanOrEqual(2)
    }
  })
})
