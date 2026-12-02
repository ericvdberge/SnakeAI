import type { SavedBestRun } from '../../layers/neural/app/composables/useTraining'
import type { SnakeView } from '../../layers/snake/app/composables/useSnakeGame'

/** The move the course is looking at, shared by all lessons (so the numbers stay the same as you go). */
const moveIndex = ref(0)
const pickedFor = ref<SavedBestRun<SnakeView> | null>(null)
const quickTraining = ref(false)

/** A good move to teach with: the first apple after a few moves, otherwise a move a third of the way in. */
function interestingMove(run: SavedBestRun<SnakeView>): number {
  const apple = run.steps.findIndex((step, i) => i >= 8 && step.reward >= 10)
  return apple >= 0 ? apple : Math.floor(run.steps.length / 3)
}

/**
 * The snake's best game as course material: one selected move, explained with real numbers
 * (useMoveExplanation), plus a quick way to train a snake if there is no best game yet.
 */
export function useCourseReplay() {
  const training = useSnakeTraining()
  const run = computed(() => training.bestRun.value)

  // a new best game: start at an interesting move of it
  watch(run, (next) => {
    if (next && next !== pickedFor.value) {
      pickedFor.value = next
      moveIndex.value = interestingMove(next)
    }
  }, { immediate: true })

  const index = computed(() => Math.min(moveIndex.value, Math.max(0, (run.value?.steps.length ?? 1) - 1)))
  const explanation = computed(() => (run.value ? useMoveExplanation(run.value, index.value) : null))

  function setMove(i: number) {
    moveIndex.value = Math.max(0, Math.min(i, (run.value?.steps.length ?? 1) - 1))
  }

  /** Jump to the next move where the snake ate an apple. */
  function nextApple() {
    const steps = run.value?.steps ?? []
    const next = steps.findIndex((step, i) => i > index.value && step.reward >= 10)
    setMove(next >= 0 ? next : steps.findIndex(step => step.reward >= 10))
  }

  /** Train at full speed until there's a decent game to learn from (or 40 s pass). */
  function quickTrain() {
    if (quickTraining.value) return
    quickTraining.value = true
    training.setSpeed(Infinity)
    training.start()
    const started = Date.now()
    const timer = setInterval(() => {
      if ((training.bestRun.value?.score ?? 0) >= 20 || Date.now() - started > 40_000) {
        clearInterval(timer)
        training.pause()
        training.setSpeed(2)
        quickTraining.value = false
      }
    }, 500)
  }

  return {
    training,
    run,
    index,
    explanation,
    setMove,
    nextApple,
    quickTrain,
    quickTraining: readonly(quickTraining),
  }
}
