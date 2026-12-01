import type { Loss } from './useNeuralNetwork'

/**
 * Categorical cross-entropy: how wrong is a classifier?
 *
 * Used with a softmax output layer, which gives one probability per class, e.g.
 *   probabilities [0.7, 0.2, 0.1] and the correct class is 0.
 *
 *   loss = −log(probability of the correct class)
 *
 *   probability 1.0 → loss 0     (sure and right)
 *   probability 0.5 → loss 0.69
 *   probability 0.1 → loss 2.30  (it gave the right answer only 10%: big loss)
 *
 * Only the probability of the correct class matters; softmax already makes the others smaller
 * when that one grows.
 */
export function useCategoricalCrossEntropy(): Loss<number> {
  // log(0) is −infinity, so keep probabilities a tiny bit away from 0 and 1.
  const clip = (p: number) => Math.min(Math.max(p, 1e-7), 1 - 1e-7)

  return {
    forward: (probabilities, correctClass) => -Math.log(clip(probabilities[correctClass]!)),

    // The slope of −log(p) is −1/p, and only for the correct class. A low probability gives a big
    // push upwards. (Together with softmax's backward this works out to "probability − 1" for the
    // correct class and "probability" for the others.)
    backward: (probabilities, correctClass) =>
      probabilities.map((p, i) => (i === correctClass ? -1 / clip(p) : 0)),
  }
}
