/**
 * A "decoder" explains one formula for people who don't read maths fluently:
 * what it says in plain words, what every symbol means (and what it's called in the code),
 * the same formula as a few lines of JavaScript, and a worked example with small numbers.
 */
export interface FormulaDecoder {
  /** The formula in one or two plain sentences. */
  words: string
  /** [symbol in LaTeX, what it means, its name in the code (optional)] */
  symbols?: [string, string, string?][]
  /** The formula written as JavaScript. */
  code?: string
  /** A worked example, one line per step. */
  example?: string[]
}
