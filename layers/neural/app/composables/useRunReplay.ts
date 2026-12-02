import type { Ref } from 'vue'

/**
 * Plays back a recorded list of steps like a video: play/pause, step, seek and speed.
 * `index` goes from 0 to `length` (the extra last position shows the final state after the last move).
 */
export function useRunReplay(length: Ref<number>, movesPerSecond = 8) {
  const index = ref(0)
  const playing = ref(false)
  const speed = ref(1)
  let timer: ReturnType<typeof setTimeout> | null = null

  function tick() {
    if (index.value >= length.value) {
      playing.value = false
      return
    }
    index.value++
    timer = setTimeout(tick, 1000 / (movesPerSecond * speed.value))
  }

  function pause() {
    playing.value = false
    if (timer) clearTimeout(timer)
    timer = null
  }

  function play() {
    pause()
    if (index.value >= length.value) index.value = 0
    playing.value = true
    timer = setTimeout(tick, 1000 / (movesPerSecond * speed.value))
  }

  function seek(to: number) {
    index.value = Math.max(0, Math.min(length.value, to))
  }

  // a new recording starts from the beginning
  watch(length, () => {
    pause()
    index.value = 0
  })
  onBeforeUnmount(pause)

  return {
    index,
    playing,
    speed,
    play,
    pause,
    toggle: () => (playing.value ? pause() : play()),
    seek,
    step: (delta: number) => {
      pause()
      seek(index.value + delta)
    },
  }
}
