/**
 * The source code the course shows. Every snippet is cut from the real file at build time (?raw),
 * so the course always shows the code that actually runs. tests/course.test.ts checks that every
 * `from`/`to` marker still exists, so a refactor can't silently break a lesson.
 */
import type { CodeRef } from '../utils/courseCode'
import activationSource from '../../layers/neural/app/composables/useActivationFunction.ts?raw'
import denseLayerSource from '../../layers/neural/app/composables/useDenseLayer.ts?raw'
import networkSource from '../../layers/neural/app/composables/useNeuralNetwork.ts?raw'
import mseSource from '../../layers/neural/app/composables/useMeanSquaredError.ts?raw'
import cceSource from '../../layers/neural/app/composables/useCategoricalCrossEntropy.ts?raw'
import sgdSource from '../../layers/neural/app/composables/useSGDOptimizer.ts?raw'
import dqnSource from '../../layers/neural/app/composables/useDQNAgent.ts?raw'
import memorySource from '../../layers/neural/app/composables/useReplayMemory.ts?raw'
import epsilonSource from '../../layers/neural/app/composables/useEpsilonGreedy.ts?raw'
import sensorsSource from '../../layers/snake/app/composables/useSensors.ts?raw'
import networkTestSource from '../../tests/network.test.ts?raw'

const N = 'layers/neural/app/composables/'

export const CODE = {
  denseForward: { file: `${N}useDenseLayer.ts`, source: denseLayerSource, from: '/** Forward pass: inputs → outputs. */', to: 'return layer.outputs' },
  denseInit: { file: `${N}useDenseLayer.ts`, source: denseLayerSource, from: '// Start with small random weights.', to: 'biases: Array.from' },
  denseBackward: { file: `${N}useDenseLayer.ts`, source: denseLayerSource, from: '* Backward pass (backpropagation through this layer).', to: 'return layer.inputs.map' },
  relu: { file: `${N}useActivationFunction.ts`, source: activationSource, from: 'export function useRelu()', to: '^}' },
  sigmoid: { file: `${N}useActivationFunction.ts`, source: activationSource, from: 'export function useSigmoid()', to: 'backward: (outputs, dOutputs) => dOutputs.map((d, i) => d * outputs[i]! * (1 - outputs[i]!))' },
  softmax: { file: `${N}useActivationFunction.ts`, source: activationSource, from: 'export function useSoftmax()', to: 'return outputs.map((y, i) => y * (dOutputs[i]! - weightedAverage))' },
  networkForward: { file: `${N}useNeuralNetwork.ts`, source: networkSource, from: '/** Run the input through every layer.', to: 'return outputs' },
  networkBuild: { file: `${N}useNeuralNetwork.ts`, source: networkSource, from: '// Each layer\'s inputs are the previous layer\'s neurons', to: 'useDenseLayer(i === 0' },
  networkBackward: { file: `${N}useNeuralNetwork.ts`, source: networkSource, from: '/** Backpropagation: send dLoss/dOutput back', to: 'for (let i = layers.length - 1' },
  networkTrain: { file: `${N}useNeuralNetwork.ts`, source: networkSource, from: '* One learning step on a batch of examples.', to: 'return totalLoss / examples.length' },
  mse: { file: `${N}useMeanSquaredError.ts`, source: mseSource, from: 'export function useMeanSquaredError()', to: 'backward: (outputs, targets)' },
  cce: { file: `${N}useCategoricalCrossEntropy.ts`, source: cceSource, from: 'export function useCategoricalCrossEntropy()', to: 'probabilities.map((p, i) => (i === correctClass' },
  sgd: { file: `${N}useSGDOptimizer.ts`, source: sgdSource, from: 'update(layer: DenseLayer, batchSize: number)', to: 'layer.biasGradients[neuron] = 0' },
  gradientCheck: { file: 'tests/network.test.ts', source: networkTestSource, from: '/** Backprop\'s gradients must match', to: 'expect(Math.abs(numeric - analytic))' },
  spiralTraining: { file: 'tests/network.test.ts', source: networkTestSource, from: 'it(\'learns to classify the spiral dataset', to: 'expect(accuracy()).toBeGreaterThan' },
  sensors: { file: 'layers/snake/app/composables/useSensors.ts', source: sensorsSource, from: '/** Read all 11 sensors. */', to: 'yes(view.food.x < head.x)' },
  dqnAct: { file: `${N}useDQNAgent.ts`, source: dqnSource, from: '/** 1. Pick a move for this state. */', to: 'return { action, qValues, activations, explored }' },
  dqnLearn: { file: `${N}useDQNAgent.ts`, source: dqnSource, from: '/** 3. Learn from a random handful of remembered moves.', to: 'return averageLoss' },
  dqnOptions: { file: `${N}useDQNAgent.ts`, source: dqnSource, from: 'export const DEFAULT_DQN_OPTIONS', to: '^}' },
  memory: { file: `${N}useReplayMemory.ts`, source: memorySource, from: 'export function useReplayMemory', to: 'get size()' },
  epsilon: { file: `${N}useEpsilonGreedy.ts`, source: epsilonSource, from: 'choose(qValues: number[], explore = true)', to: 'epsilon = Math.max(options.end, epsilon * options.decay)' },
} satisfies Record<string, CodeRef>

export type CodeName = keyof typeof CODE
