# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SnakeAI: a snake game plus a from-scratch neural network that learns to play it with reinforcement learning (Double DQN). It also has an animated 3D dashboard that shows the network training live. Nuxt 4 SPA (`ssr: false`), TypeScript, three.js. There's no ML library: the network, backprop and gradient descent are hand-written.

## Commands

```bash
npm install                 # also runs `nuxt prepare` (generates .nuxt/, needed by tests and typecheck)
npm run dev                 # dev server
npm run build && node .output/server/index.mjs   # production build + serve
npm test                    # vitest (plain Node, no Nuxt runtime)
npx vitest run tests/network.test.ts             # one file
npx vitest run -t "gradient check"               # tests by name
npm run typecheck           # nuxt typecheck (vue-tsc)
```

There is no linter configured.

## Conventions

- **No classes.** Everything is a composable function (`useX`) that closes over its state and returns a plain object; expose mutable counters with getters (see `useDQNAgent`). The user explicitly asked for this.
- Composables in `layers/*/app/composables/` are auto-imported by Nuxt, but the framework-free ones (`useSnakeGame`, `useSnakeEnvironment`, `useNeuralNetwork`, `useDQNAgent`, `useTrainer`, `useTrainingWorker`) must not use Vue/Nuxt APIs: they run inside the Web Worker and in tests, which import them by relative path.

## Architecture

Nuxt 4 auto-registers both layers in `layers/`; the root `app/` only wires them together.

- **`layers/snake`**: `useSnakeGame` (grid logic, state in `game.state`), `useSnakeEnvironment` (RL wrapper: 11 binary features, 3 relative actions, rewards +10 food / −10 death / ±0.1 distance shaping), `usePlayableSnake` + `pages/play.vue` (human play), `SnakeBoard.vue` (canvas renderer of a `SnakeView`).
- **`layers/neural`**: knows nothing about snake. An environment is anything matching the `Environment` interface in `useTrainer.ts`.
  - `useNeuralNetwork(inputCount).dense(n, act)…build({ learningRate })`: a builder for a network with `predict`, `forward` (every layer's output), `computeGradients(examples)` (backprop, one sample at a time), `train(examples)` (plain gradient descent on mean squared error), and `clone`/`copyFrom`. Weights are `[neuron][input]`; examples are `{ input, target }`. **This file is meant for learning from:** keep it readable and commented (loops over neurons, no batch matrices or fancy optimizers) and keep the backprop steps explicit.
  - `useDQNAgent(network, options)`: epsilon-greedy moves, an array replay memory, a target-network clone, Double DQN. It builds `{ input, target }` examples where only the taken action's Q-value moves toward `reward + γ·Q_target(next, argmax Q(next))`, clipped to ±1 per step.
  - `useTrainer(env, agent)`: episode loop and per-episode stats. It also records every move of the current episode (view, activations, Q-values, action) and keeps the highest-scoring one as `bestRun`, with the weights and biases at its end.
  - `useTrainingWorker(self, envFactory)` runs in the worker: builds network + agent from a `TrainingSetup`, steps at `stepsPerTick`, and posts a `TrainingFrame` (weights flattened to Float32Array, activations, game view, finished episodes) every ~50 ms. `useTraining(createWorker, setup, storageKey)` is the main-thread side: reactive frame/episodes, weight snapshots every 1.5 s for the replay timeline, and `bestRun` (saved to localStorage together with its learning curve). It has no lifecycle hooks: the app creates **one shared instance** (`useSnakeTraining`), so training keeps running across pages.
  - `useRunReplay(length)`: play, pause, step, seek and speed over a recorded run.
  - Visuals: `useNetworkScene` (three.js: instanced neurons, additive line connections coloured by weight and flashing on weight deltas, particle stream hopping along strong connections, layer rings, bloom, orbit/fly-through camera) wrapped by `NetworkScene.vue`; `MetricChart.vue` and `WeightHeatmap.vue` are canvas 2D.
- **Root `app/`**: `workers/snakeTraining.worker.ts` is the only place the layers meet (`useTrainingWorker(self, cfg => useSnakeEnvironment(cfg))`). `composables/useSnakeTraining.ts` creates that worker via `new Worker(new URL(...), { type: 'module' })`. `pages/index.vue` is the dashboard (3D stage, speed/train/demo controls, replay scrubber, charts, network builder that calls `reset()` with new hidden layers). `pages/learn.vue` replays the best run with the board and a `centered` NetworkScene side by side, plus per-move panels (sensors, one neuron's bias + Σ w·x, Q-values) and short lessons.

## Gotchas

- Tests need `.nuxt/` to exist (vitest reads the generated tsconfig). Run `npx nuxt prepare` if tests fail with `Tsconfig not found`.
- `tests/dqn.test.ts` has an integration test that trains snake for 150 episodes (~10 s); it's seeded, so it's deterministic.
- Headless Chromium renders the 3D scene with SwiftShader; for screenshots launch with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
