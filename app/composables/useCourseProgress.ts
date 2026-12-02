const KEY = 'snake-ai:course-progress'
const done = ref<string[]>(load())

function load(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  }
  catch {
    return []
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(done.value))
  }
  catch {
    // storage blocked: progress is kept for this visit only
  }
}

/** Which course lessons are finished, remembered in this browser. */
export function useCourseProgress() {
  return {
    done: readonly(done),
    isDone: (slug: string) => done.value.includes(slug),
    markDone(slug: string) {
      if (!done.value.includes(slug)) {
        done.value = [...done.value, slug]
        save()
      }
    },
    markUndone(slug: string) {
      done.value = done.value.filter(s => s !== slug)
      save()
    },
  }
}
