/**
 * Accuracy: the share of examples a classifier got right (0 = none, 1 = all).
 *
 * For each example, the predicted class is the output with the highest probability.
 *
 *   useAccuracy([[0.7, 0.3], [0.4, 0.6]], [0, 0])  // → 0.5 (first right, second wrong)
 *
 * Loss tells the network *how* wrong it is (to learn from); accuracy is easier for people to read.
 */
export function useAccuracy(predictions: number[][], correctClasses: number[]): number {
  const correct = predictions.filter((probabilities, i) => {
    const predictedClass = probabilities.indexOf(Math.max(...probabilities))
    return predictedClass === correctClasses[i]
  })
  return correct.length / predictions.length
}
