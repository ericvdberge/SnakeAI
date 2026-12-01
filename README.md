# SnakeAI

A snake game and a neural network, written from scratch, that learns to play it through reinforcement learning (Double DQN). An animated 3D dashboard shows it training live.

- **Training dashboard** (`/`): signals stream through the layers in 3D, connections flash when their weights update, and a replay timeline lets you scrub through how the network changed. It also has live charts, weight heatmaps, the agent's current game and a network builder.
- **Learn** (`/learn`): replays the best game move by move, with the board next to the network that played it. It shows what the network saw, one neuron's arithmetic, the Q-values it compared, and how it learned.
- **Play yourself** (`/play`): the same game with the same rules.

```bash
npm install
npm run dev
```

## Structure

Nuxt 4 with two layers:

| Layer | What's in it |
| --- | --- |
| `layers/snake` | Game logic, the RL environment, the board renderer, the `/play` page |
| `layers/neural` | Network builder, DQN agent, training worker, 3D visuals and charts |

`useNeuralNetwork.ts` is written to be read and learned from: neurons, the forward pass, backpropagation and gradient descent, all step by step with comments.

Building and training a network:

```ts
const network = useNeuralNetwork(11)
  .dense(24, 'relu')
  .dense(16, 'relu')
  .dense(3, 'linear')
  .build({ learningRate: 0.03 })

const trainer = useTrainer(useSnakeEnvironment(), useDQNAgent(network))
while (true) trainer.step()
```
