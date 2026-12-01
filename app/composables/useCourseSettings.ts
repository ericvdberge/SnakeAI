const KEY = 'snake-ai:course-settings'

function load(): { explainAll: boolean } {
  try {
    return { explainAll: false, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  }
  catch {
    return { explainAll: false }
  }
}

const settings = reactive(load())
watch(settings, () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  }
  catch {
    // storage blocked: the setting lasts for this visit only
  }
})

/** Course reading preferences, remembered in this browser. `explainAll` opens every formula's decoder. */
export function useCourseSettings() {
  return settings
}
