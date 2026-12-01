import type { Loss } from './useNeuralNetwork'

/**
 * Squared error: how far off is the output from the target, for outputs that are plain numbers?
 *
 *   loss = Σ ½ × (output − target)²
 *
 * Squaring makes every miss positive and punishes big misses much more than small ones.
 * The ½ is only there to make the gradient neat. useNeuralNetwork.train() averages this over all
 * examples, which makes it the *mean* squared error.
 *
 * Used by the snake agent: its outputs are Q-values (any number), and the target is the value
 * it should have predicted.
 */
export function useMeanSquaredError(): Loss<number[]> {
  return {
    forward: (outputs, targets) => outputs.reduce((total, output, i) => total + 0.5 * (output - targets[i]!) ** 2, 0),
    // The slope of ½ (output − target)² is simply (output − target):
    // too high → positive → the weights get pushed down, too low → negative → pushed up.
    backward: (outputs, targets) => outputs.map((output, i) => output - targets[i]!),
  }
}
