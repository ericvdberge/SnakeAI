# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SnakeAI: a snake game plus a from-scratch neural network that learns to play it with reinforcement learning (Double DQN). It also has an animated 3D dashboard that shows the network training live. Nuxt 4 SPA (`ssr: false`), TypeScript, three.js. There's no ML library: the network, backprop and Adam are hand-written.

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
  - `useNeuralNetwork(inputSize).dense(n, act)…build()`: builder → network with `forward`/`backward`/`update` (Adam)/`train(inputs, lossGradient)`/`predict`/`clone`. Batches are `number[][]`, weights `[neuron][input]`.
  - `useDQNAgent(network, options)`: epsilon-greedy, array replay memory, target network clone, Double DQN with Huber gradient passed to `network.train`.
  - `useTrainer(env, agent)`: episode loop and per-episode stats.
  - `useTrainingWorker(self, envFactory)` runs in the worker: builds network + agent from a `TrainingSetup`, steps at `stepsPerTick`, and posts a `TrainingFrame` (weights flattened to Float32Array, activations, game view, finished episodes) every ~50 ms. `useTraining(createWorker, setup)` is the main-thread side: reactive frame/episodes, plus weight snapshots every 1.5 s for the replay timeline.
  - Visuals: `useNetworkScene` (three.js: instanced neurons, additive line connections coloured by weight and flashing on weight deltas, particle stream hopping along strong connections, layer rings, bloom, orbit/fly-through camera) wrapped by `NetworkScene.vue`; `MetricChart.vue` and `WeightHeatmap.vue` are canvas 2D.
- **Root `app/`**: `workers/snakeTraining.worker.ts` is the only place the layers meet (`useTrainingWorker(self, cfg => useSnakeEnvironment(cfg))`). `composables/useSnakeTraining.ts` creates that worker via `new Worker(new URL(...), { type: 'module' })`. `pages/index.vue` is the dashboard (3D stage, speed/train/demo controls, replay scrubber, charts, network builder that calls `reset()` with new hidden layers).

## Gotchas

- Tests need `.nuxt/` to exist (vitest reads the generated tsconfig). Run `npx nuxt prepare` if tests fail with `Tsconfig not found`.
- `tests/dqn.test.ts` has an integration test that trains snake for 150 episodes (~10 s); it's seeded, so it's deterministic.
- Headless Chromium renders the 3D scene with SwiftShader; for screenshots launch with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
