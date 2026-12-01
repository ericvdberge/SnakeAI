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

- **The code is for learning.** The user is learning neural networks from this repo. Keep one concept per small composable file, explain every step in comments (in plain words, not jargon), prefer readable loops over clever code, and give each concept its own tests (numerical gradient checks for anything with a backward pass). The reading order is in README.md; keep it up to date when adding files.
- **No classes.** Everything is a composable function (`useX`) that returns a plain object (methods refer to the object itself, e.g. `layer.weights`); expose mutable counters with getters (see `useDQNAgent`). The user explicitly asked for this.
- Composables in `layers/*/app/composables/` are auto-imported by Nuxt, but the game, network and agent composables must not use Vue/Nuxt APIs: they run inside the Web Worker and in tests, which import them by relative path. Only `usePlayableSnake`, `useKeyInput`, `useTraining`, `useRunReplay` and `useNetworkScene` use Vue.

## Architecture

Nuxt 4 auto-registers both layers in `layers/`; the root `app/` only wires them together.

- **`layers/snake`**: `useSnake` (body, heading, `turn`/`steer`/`nextHead`/`moveTo`; exports `TURN`, `turnDirection`), `useApple`, `useSnakeGame` (rules; exports `isDeadly` and the `SnakeView` type), `useSensors` (11 binary inputs read from a `SnakeView`; also `cellsAround` for drawing), `useRewards` (+10 food / −10 death / +0.1 closer / −0.15 further), `useSnakeEnvironment` (glue for the agent: `reset`, `step(move)`, `view`, labels), `useKeyInput` + `usePlayableSnake` + `pages/play.vue` (human play), `SnakeBoard.vue` (canvas renderer; `sensors` prop draws the danger cells and a line to the apple).
- **`layers/neural`**: knows nothing about snake. An environment is anything matching the `Environment` interface in `useTrainer.ts`.
  - Network pieces, one sample at a time, weights `[neuron][input]`: `useActivationFunction` (relu/sigmoid/tanh/linear/softmax, each `forward(sums)` + `backward(outputs, dOutputs)`), `useDenseLayer` (forward; backward accumulates `weightGradients`/`biasGradients` and returns dInputs), `useMeanSquaredError` and `useCategoricalCrossEntropy` (the `Loss<Target>` interface from `useNeuralNetwork`), `useAccuracy`, `useSGDOptimizer` (applies the averaged gradients and clears them), `useRandom` (seeded).
  - `useNeuralNetwork(inputCount).dense(n, act)…build({ learningRate, seed })`: `forward` (every layer's outputs), `predict`, `backward`, `train(examples, loss)`, `clone`/`copyFrom`.
  - Agent pieces: `useReplayMemory`, `useEpsilonGreedy` (+ `bestAction`), and `useDQNAgent(network, options)`, which builds `{ input, target }` examples where only the taken move's Q-value moves toward `reward + γ·Q_target(next, argmax Q(next))` (clipped to ±1 per step) and trains them with squared error.
  - `useTrainer(env, agent)`: episode loop and per-episode stats. It also records every move of the current episode (view, activations, Q-values, action) and keeps the highest-scoring one as `bestRun`, with the weights and biases at its end.
  - `useTrainingWorker(self, envFactory)` runs in the worker: builds network + agent from a `TrainingSetup`, steps at `stepsPerTick`, and posts a `TrainingFrame` (weights flattened to Float32Array, activations, game view, finished episodes) every ~50 ms. `useTraining(createWorker, setup, storageKey)` is the main-thread side: reactive frame/episodes, weight snapshots every 1.5 s for the replay timeline, and `bestRun` (saved to localStorage together with its learning curve). It has no lifecycle hooks: the app creates **one shared instance** (`useSnakeTraining`), so training keeps running across pages.
  - `useRunReplay(length)`: play, pause, step, seek and speed over a recorded run.
  - `useMoveExplanation(run, index)` (framework-free, tested): rebuilds the network from a best run's end-of-game weights and explains one move: per-hidden-layer neuron math (top terms), Q-values, real value = reward + γ·max Q(next), the error, and the weights after one gradient step (`topChanges`, `weightsAfter`).
  - Visuals: `useNetworkScene` (three.js: instanced neurons, additive line connections coloured by weight and flashing on weight deltas, particle stream hopping along strong connections, layer rings, bloom, orbit/fly-through camera) wrapped by `NetworkScene.vue`. `setFocus(SceneFocus)` dims everything but some layers, one neuron with its incoming connections, or gold-highlighted connections, can run the particle stream backwards, and turns the camera towards it. `projectFocus()` drives the `spotlight` prop's CSS blur mask; `MetricChart.vue` and `WeightHeatmap.vue` are canvas 2D.
- **Root `app/`**: `workers/snakeTraining.worker.ts` is the only place the layers meet (`useTrainingWorker(self, cfg => useSnakeEnvironment(cfg))`). `composables/useSnakeTraining.ts` creates that worker via `new Worker(new URL(...), { type: 'module' })`. `pages/index.vue` is the dashboard (3D stage, speed/train/demo controls, replay scrubber, charts, network builder that calls `reset()` with new hidden layers). `pages/learn.vue` replays the best run with the board and a `centered` NetworkScene side by side, plus per-move panels (sensors, one neuron's bias + Σ w·x, Q-values) and short lessons. `components/MoveTour.vue` is the fullscreen guided tour (chapters built from `useMoveExplanation`, each with a `SceneFocus` and an animated card; ←/→, Esc, Space for autoplay).

## The course (`/course`)

- `app/course/syllabus.ts`: the outline (3 parts, 10 lessons), learning objectives and the quiz questions. `app/course/code.ts`: every code snippet the course shows, as `?raw` imports cut by `from`/`to` line markers (a marker starting with `^` matches a line start). **`tests/course.test.ts` fails if a marker no longer exists**, so when you rename or rewrite a line a lesson points at, update the marker in `code.ts`.
- `app/pages/course/index.vue` (overview) and `app/pages/course/[slug].vue` (lesson player: syllabus sidebar, header, the lesson body loaded from `components/course/lesson/<Name>.vue`, quiz, navigation).
- Building blocks in `app/components/course/`: `Tex` (KaTeX), `Code` (snippet with line numbers and highlighted lines), `Section` (Theory / In the code / In the replay / Try it), `Replay` (best game + focused 3D network, shared selected move), `Quiz`, `Plot` (SVG function plot), and the labs in `lab/`.
- **The learner can't read maths notation fluently: every block formula must be decodable.** In lessons, write block formulas as `<CourseFormula :expr="T.x" :decode="D.x" />` with a `FormulaDecoder` (plain words, symbol table with the code name, code, worked example with small numbers) in `app/course/decoders/part1|2|3.ts`; `tests/course.test.ts` fails on a lesson formula without a decoder (a bare `<CourseTex :expr="T.…" block />`) or a `D.key` that doesn't exist. Lesson 0 (`lesson/MathPrimer.vue`, slug `math`) is the symbol → JavaScript dictionary plus the `lab/Stepper.vue` formula debugger. Every quiz question needs a `hint` (how to work it out, in plain words, without the answer). `useCourseSettings().explainAll` opens every decoder. Check worked examples by hand: they must be exactly right.
- `useCourseReplay` (shared selected move + `useMoveExplanation` + quick training) and `useCourseProgress` (finished lessons in localStorage).
- Lessons use full notation. Write formulas with `String.raw` in `<script>`; inside template expressions, a LaTeX command in a plain string needs `\\` (`'\\rightarrow'`), otherwise `\r` becomes a carriage return. Numbers quoted in lesson text (e.g. spiral accuracies) were measured. Re-measure before changing them.
- Lab layouts use `minmax(0, 1fr)` grid columns, so sliders don't widen the page on phones.

## Gotchas

- Tests need `.nuxt/` to exist (vitest reads the generated tsconfig). Run `npx nuxt prepare` if tests fail with `Tsconfig not found`.
- `tests/dqn.test.ts` has an integration test that trains snake for 150 episodes (~10 s), and `tests/network.test.ts` trains on the spiral dataset in `layers/neural/data/` (~2 s). Both are seeded, so they're deterministic.
- Vitest hides `console.log` output from passing tests; write to a file if you need numbers from an experiment.
- Headless Chromium renders the 3D scene with SwiftShader; for screenshots launch with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
