/**
 * Random numbers you can repeat.
 *
 * Math.random() gives different numbers every run. For learning and testing it's handy to get the
 * *same* "random" numbers each time, so a run can be replayed exactly. This tiny generator
 * (called mulberry32) turns a starting number, the seed, into a stream of numbers between 0 and 1.
 *
 *   const random = useRandom(42)
 *   random() // 0.6011… (always the same for seed 42)
 */
export function useRandom(seed = Date.now()): () => number {
  let state = seed >>> 0

  return () => {
    // Scramble the state with a few multiplications and bit shifts…
    state = (state + 0x6D2B79F5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    // …and turn the 32-bit result into a number between 0 and 1.
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
