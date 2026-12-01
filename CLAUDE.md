# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SnakeAI is a neural network + reinforcement learning project: a snake game that an AI will learn to play. It is a Nuxt 3 (Vue 3, TypeScript) app with Vuetify, and the neural network is written from scratch (mathjs is a helper, not an ML library). Its terminology (dense layer, `forward`/`backward`, `dinputs`/`dweights`/`dbiases`, softmax + categorical cross-entropy, SGD optimizer) follows the "Neural Networks from Scratch" style.

## Commands

Use **yarn** (`yarn.lock` is the lockfile that works; `npm ci` fails on a peer-dependency conflict). The pinned deps declare old Node engines, so on modern Node install with:

```bash
yarn install --frozen-lockfile --ignore-engines
```

- `yarn dev`: dev server (`nuxt dev`)
- `yarn build` / `yarn generate` / `yarn preview`: production build and static output
- `yarn test`: run all tests once (`vitest --run --reporter verbose --globals`)
- Single file: `npx vitest --run --globals tests/math.test.ts`
- Single test by name: `npx vitest --run --globals -t "dot product"`

There is no linter configured. `tsconfig.json` extends `.nuxt/tsconfig.json`, which `nuxt prepare` creates (it runs on postinstall).

Known state: the `relu` and `softmax` tests currently fail because the tests pass 1-D vectors while `reluActivation`/`softmaxActivation` now take batches (`number[][]`). `relu.forward` also discards its `map` result, so it returns its input unchanged.

## Architecture

- **SPA only**: `ssr: false` in `nuxt.config.ts`. Everything under `composables/**` is auto-imported (`imports.dirs`), so pages and composables call `useGame`, `useSnake`, `useNeuralNetwork` and others without imports. Tests run outside Nuxt and must import them explicitly with relative paths.
- **`composables/contracts.ts`** holds all shared interfaces (`INeuralNetwork`, `ILayer`, `ILayerState`, `IActivationFunction`, `ISnake`, `IGame` and others).
- **Composable pattern**: each composable keeps **module-level singleton state** (e.g. `let snake`, `const game`) and returns functions. Game modules share state through Nuxt `useState` keys: `'playGround'` (the canvas 2D context), `'game'`, `'snake'`, `'apple'` and `'sensor'`. Initialization order matters: `useGame(canvas)` must run first because it registers `playGround` and `game`, which `useSnake`/`useApple`/`useSensor` read in their `setup()`.

### Game (`composables/Game/`, `pages/index.vue`)
`useGame.play(callback)` is a recursive `setTimeout` loop at `framesPerSecond`. On each tick, `pages/index.vue` updates and draws the sensor, draws the snake and apple, moves the snake, handles apple eating (score), and resets on game over (only wall collision is checked). Movement is on a 10px grid in a 400px canvas. `composables/AI/sensor.ts` computes and draws the four diagonal "sensor" rays from the snake head (shown in developer mode); they are intended as network inputs but are not wired in yet.

### Neural network (`composables/AI/`, `pages/debug.vue`)
- `useNeuralNetwork({ structure }, X)` builds one dense layer per entry in `structure` with random weights/biases in [-1, 1] and runs a forward pass at init, storing `layers` (with `forward`/`backward`) and `layerStates` (inputs/weights/biases/outputs, used for display). Weights are shaped `[neurons][inputs]`. Data is batched: `number[][]`, one row per sample.
- `activationFunction.ts`: relu, step, sigmoid and softmax, each a factory returning `{ forward, backward }` (with closure state).
- `categoricalCrossEntropy.ts` (loss, clipped to 1e-7), `accuracy.ts` (argmax vs. sparse labels), `optimizer.ts` (`useSGDOptimizer`, which returns a **new** layer built through `createLayer` rather than mutating the old one), and `math.ts` (hand-written `multiply`/`dot`/`eye`).
- `/debug` page: loads the toy dataset `public/X.json` (2-D points) and `public/y.json` (sparse class labels), trains a single 3-neuron dense layer + softmax for 5000 epochs, and plots loss and accuracy with Plotly (imported dynamically). This is a work-in-progress testbed for backpropagation; the game does not use the network yet.
