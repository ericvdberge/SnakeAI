# SnakeAI

A snake game and a neural network, written from scratch, that learns to play it through reinforcement learning (Deep Q-learning). An animated 3D dashboard shows it training live.

- **Course** (`/course`): *Neural networks from scratch, explained with a snake*. Ten lessons, from the neuron to deep Q-learning, in full mathematical notation. Every lesson pairs the theory with the real code from this repo, the real numbers from the snake's best game in 3D, an interactive lab, and a quiz. Progress is saved in your browser. **You don't need to be good at maths:** lesson 0 translates every symbol into JavaScript (with a step-by-step formula debugger), every formula has a **Decode** button (plain words, symbol by symbol, as code, with small numbers), and every quiz question has a hint.
- **Training dashboard** (`/`): signals stream through the layers in 3D, connections flash when their weights update, and a replay timeline lets you scrub through how the network changed. It also has live charts, weight heatmaps, the agent's current game and a network builder.
- **Learn** (`/learn`): replays the best game move by move, with the board (and what its sensors see) next to the network that played it. It shows one neuron's arithmetic, the Q-values it compared, and how it learned. **"Explain this move step by step"** opens a guided tour that follows one move through the network chapter by chapter: what it sees, how neurons add up, its answer, the reward, the error, backpropagation and the weight changes. The part being explained stays sharp and the rest is blurred.
- **Play yourself** (`/play`): the same game with the same rules. Tick "Show sensors" to see what the AI sees.

```bash
npm install
npm run dev
npm test
```

## Learning the code

Every concept is a small composable in its own file, with comments explaining each step, and its own tests in `tests/`. Read them in this order.

**The game** (`layers/snake/app/composables/`)

| # | File | What it is |
| --- | --- | --- |
| 1 | `useSnake.ts` | The snake's body, its heading, and how it moves and turns |
| 2 | `useApple.ts` | Placing the apple on a free cell |
| 3 | `useSnakeGame.ts` | The rules: crash, eat, grow, starve |
| 4 | `useSensors.ts` | The 11 yes/no answers the AI gets instead of a picture |
| 5 | `useRewards.ts` | The points for each move: the only way the AI learns what's good |
| 6 | `useSnakeEnvironment.ts` | The game as the AI experiences it: sensors in, move out, reward back |

**The neural network** (`layers/neural/app/composables/`)

| # | File | What it is |
| --- | --- | --- |
| 7 | `useActivationFunction.ts` | relu, sigmoid, tanh, linear, softmax: forward and backward |
| 8 | `useDenseLayer.ts` | One layer of neurons: `activation(bias + Σ weight × input)`, plus backpropagation |
| 9 | `useMeanSquaredError.ts`, `useCategoricalCrossEntropy.ts` | Loss: how wrong is an answer, and in which direction to fix it |
| 10 | `useAccuracy.ts` | The share of answers a classifier got right |
| 11 | `useSGDOptimizer.ts` | Learning: `weight −= learningRate × gradient` |
| 12 | `useNeuralNetwork.ts` | Layers in a row, built with `.dense()`, trained with `train(examples, loss)` |

**The agent that learns to play** (`layers/neural/app/composables/`)

| # | File | What it is |
| --- | --- | --- |
| 13 | `useReplayMemory.ts` | The notebook of past moves it learns from |
| 14 | `useEpsilonGreedy.ts` | When to try a random move and when to pick the best one |
| 15 | `useDQNAgent.ts` | Pick a move, remember it, learn its real value: `reward + 0.9 × best next value` |
| 16 | `useTrainer.ts` | Plays game after game and keeps the best one |
| 17 | `useMoveExplanation.ts` | One move, explained with real numbers: the sums, the error, the weight changes (used by the tour) |

The rest is infrastructure: running training in a Web Worker (`useTrainingWorker`, `useTraining`), the replay player (`useRunReplay`) and the 3D scene (`useNetworkScene`).

Two small examples to start with, both in `tests/network.test.ts`: a network learning **XOR**, and one classifying the **spiral dataset** (`layers/neural/data/`) with softmax, cross-entropy and accuracy.

```ts
const network = useNeuralNetwork(2)
  .dense(32, 'relu')
  .dense(32, 'relu')
  .dense(3, 'softmax')
  .build({ learningRate: 0.5 })

network.train(examples, useCategoricalCrossEntropy())   // examples: { input: [x, y], target: classNumber }
useAccuracy(examples.map(e => network.predict(e.input)), examples.map(e => e.target))   // → 0.83
```

## Structure

Nuxt 4 with two layers; `app/` only wires them together:

| Layer | What's in it |
| --- | --- |
| `layers/snake` | The game composables above, the board renderer, the `/play` page |
| `layers/neural` | The network and agent composables above, the training worker, 3D visuals and charts |
