import { describe, expect, it } from 'vitest'
import { CODE } from '../app/course/code'
import { COURSE, LESSONS } from '../app/course/syllabus'
import { extractLines, highlightTs } from '../app/utils/courseCode'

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
    }
  })
})
