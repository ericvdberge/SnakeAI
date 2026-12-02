import type { FormulaDecoder } from '../decoder'

/** Plain-language decoders for the formulas of part 3 (Q-learning, deep Q-learning). */
const r = String.raw

export const QLEARNING: Record<string, FormulaDecoder> = {
  loop: {
    words: 'The game as a chain: in state s₀ the agent does action a₀, gets reward r₁ and lands in state s₁; there it does a₁, gets r₂, lands in s₂, and so on until the game ends.',
    symbols: [
      ['s_t', 'the state at time t: what the agent sees (the 11 sensors)', 'state'],
      ['a_t', 'the action at time t: the move', 'action'],
      ['r_{t+1}', 'the reward that comes back after that move', 'reward'],
    ],
    code: 'let state = env.reset()\nwhile (true) {\n  const action = agent.act(state)\n  const { observation, reward, done } = env.step(action)\n  if (done) break\n  state = observation\n}',
  },
  ret: {
    words: 'The return G is all the rewards still to come, added up, where each step further in the future is multiplied by γ once more. With γ = 0.9: the next reward counts fully, the one after 90%, then 81%, and so on.',
    symbols: [
      ['G_t', 'the return from time t: everything still to come', 'G'],
      [r`\gamma`, 'gamma: the discount factor (here 0.9)', 'gamma'],
      [r`\gamma^k`, 'gamma to the power k: 0.9 × 0.9 × … (k times)', 'gamma ** k'],
      [r`\sum_{k=0}^{\infty}`, 'add up for k = 0, 1, 2, … until the game ends', 'for (let k = 0; k < rewards.length; k++)'],
    ],
    code: 'let G = 0\nfor (let k = 0; k < rewards.length; k++) {\n  G += gamma ** k * rewards[k]\n}',
    example: ['rewards 1, 1, 10 and γ = 0.9', '1 × 1 + 0.9 × 1 + 0.81 × 10', '= 1 + 0.9 + 8.1 = 10'],
  },
  recursion: {
    words: 'The return from now = the next reward + γ × the return from the next step. Everything after the first reward is just the next return, discounted once.',
    symbols: [[r`G_{t+1}`, 'the return from the next step on', 'nextReturn']],
    code: '// computing returns backwards from the end of the game\nlet G = 0\nfor (let t = rewards.length - 1; t >= 0; t--) G = rewards[t] + gamma * G',
    example: ['rewards 1, 1, 10: start at the end with G = 10', 'one step earlier: 1 + 0.9 × 10 = 10', 'the first step: 1 + 0.9 × 10 = 10'],
  },
  q: {
    words: 'Q(s, a) is the return you can expect if you take action a in state s now, and keep playing with policy π afterwards. "Expected" means the average over many games.',
    symbols: [
      [r`Q^{\pi}(s, a)`, 'the Q-value of action a in state s, when playing with policy π', 'qValues[a]'],
      [r`\pi`, 'pi: the policy, the rule for picking moves', 'agent.act'],
      [r`\mathbb{E}[\dots]`, 'the expected value: the average outcome', ''],
      [r`\big|`, '"given that": the conditions after the bar are fixed', ''],
    ],
  },
  greedy: {
    words: 'The greedy policy: in every state, pick the action with the highest Q-value. argmax gives you which action that is, not the value itself.',
    symbols: [[r`\arg\max_{a}`, 'which a makes the following as big as possible', 'q.indexOf(Math.max(...q))']],
    code: 'const action = qValues.indexOf(Math.max(...qValues))',
    example: ['Q-values [3.2, 2.1, −9.8]', 'the max is 3.2, at position 0', 'argmax = 0: go straight'],
  },
  bellman: {
    words: 'The Bellman equation: a move is worth the reward it gets right now, plus γ times the value of the best move in the state it leads to.',
    symbols: [
      [r`Q^{\ast}`, 'Q star: the Q-values of perfect play', 'the ideal network'],
      ["s'", 's prime: the next state, after the move', 'nextState'],
      [r`\max_{a'} Q^{\ast}(s', a')`, 'the value of the best move in the next state', 'Math.max(...Q(nextState))'],
    ],
    code: 'const value = reward + gamma * Math.max(...Q(nextState))',
    example: ['the move gives +0.1', 'the best move afterwards is worth 3.0', 'Q = 0.1 + 0.9 × 3.0 = 2.8'],
  },
  update: {
    words: 'The Q-learning update: compute the target (the reward plus γ times the best next value), see how far the current guess is from it, and move the guess a fraction α of the way there.',
    symbols: [
      [r`\alpha`, 'alpha: how big a fraction of the gap to close each time', 'alpha'],
      [r`\text{target} - Q(s, a)`, 'the gap between the target and the current guess', 'target - Q[s][a]'],
    ],
    code: 'const target = reward + gamma * Math.max(...Q[nextState])\nQ[state][action] += alpha * (target - Q[state][action])',
    example: ['current guess 5, reward 10, the game ends (no next state)', 'target = 10, the gap = 10 − 5 = 5', 'with α = 0.5: 5 + 0.5 × 5 = 7.5'],
  },
  epsilon: {
    words: 'ε-greedy: with probability ε pick a random move (explore), otherwise pick the move with the highest Q-value (exploit).',
    symbols: [[r`\varepsilon`, 'epsilon: the chance of a random move, e.g. 0.1 = 10%', 'epsilon']],
    code: 'const action = Math.random() < epsilon\n  ? Math.floor(Math.random() * actionCount)   // explore\n  : qValues.indexOf(Math.max(...qValues))    // exploit',
  },
}

export const DQN: Record<string, FormulaDecoder> = {
  approx: {
    words: 'Instead of a table of Q-values, a network computes them: put state s in, and output number a is the Q-value of action a. θ stands for all the network\'s weights.',
    symbols: [
      [r`\boldsymbol{\theta}`, 'theta: all the weights and biases of the network', 'network.layers'],
      [r`[\dots]_a`, 'item a of the list', 'output[a]'],
    ],
    code: 'const qValues = network.predict(state)   // e.g. [3.2, 2.1, −9.8]\nconst Q_s_a = qValues[a]',
  },
  target: {
    words: 'The training target y for a remembered move. If the game ended, it\'s just the reward. Otherwise: the reward plus γ times the next state\'s value, where the trained network picks the best next move and the frozen target network scores it.',
    symbols: [
      ['y', 'the target: what Q(s, a) should have been', 'realValue'],
      [r`\boldsymbol{\theta}^{-}`, 'theta minus: the weights of the frozen copy, the target network', 'targetNetwork'],
      [r`\arg\max_{a'} Q(s', a'; \boldsymbol{\theta})`, 'the best next move according to the network being trained', 'bestAction(network.predict(nextState))'],
    ],
    code: 'let y = reward\nif (!done) {\n  const nextMove = bestAction(network.predict(nextState))\n  y += gamma * targetNetwork.predict(nextState)[nextMove]\n}',
    example: ['reward +0.1, the network picks "straight" next', 'the target network rates "straight" at 3.0', 'y = 0.1 + 0.9 × 3.0 = 2.8'],
  },
  loss: {
    words: 'The loss for a batch of B remembered moves: for each, half the squared difference between the network\'s Q-value for the move that was made and its target y, averaged over the batch.',
    symbols: [
      [r`Q(s_k, a_k; \boldsymbol{\theta})`, 'the network\'s Q-value for move k of the batch', 'network.predict(state)[action]'],
      ['y_k', 'the target for move k', 'realValue'],
    ],
    code: 'let L = 0\nfor (const m of batch) L += 0.5 * (Q(m.state)[m.action] - target(m)) ** 2\nL /= batch.length',
  },
  vector: {
    words: 'The network trains on whole lists, so the target list is the network\'s own answer with one change: only the move that was made is moved towards y, by at most 1. The other moves keep their current value.',
    symbols: [
      [r`\mathbf{t}`, 'the target list for one remembered move', 'target'],
      [r`\operatorname{clip}(x, -1, 1)`, 'keep x between −1 and 1', 'Math.max(-1, Math.min(1, x))'],
    ],
    code: 'const target = network.predict(state)                 // a copy of its own answer\ntarget[action] += Math.max(-1, Math.min(1, y - target[action]))',
    example: ['Q = [3.0, 2.0, 1.0], the move was 0, y = 3.4', 'gap = 0.4 (within ±1)', 'target = [3.4, 2.0, 1.0]'],
  },
  grad: {
    words: 'Because the target copies the network\'s own answers for the other moves, their error is exactly 0, so their gradient is 0 and backprop leaves them alone.',
    symbols: [[r`a' \neq a`, 'every move a′ other than the one that was made', 'i !== action']],
    example: ['Q = [3.0, 2.0, 1.0], target = [3.4, 2.0, 1.0]', 'gradient Q − target = [−0.4, 0, 0]', 'only the first output gets pushed (up)'],
  },
  double: {
    words: 'Taking the maximum of noisy guesses is too optimistic on average: the highest guess is often high partly by luck. That\'s why Double DQN lets one network choose the move and another network score it.',
    symbols: [
      [r`\hat{Q}`, 'Q hat: an estimate with some noise in it', ''],
      [r`\ge`, 'is greater than or equal to', '>='],
    ],
    example: ['three moves, all truly worth 1.0', 'noisy guesses: 0.8, 1.3, 0.9', 'max of the guesses = 1.3, but the best move is really only worth 1.0'],
  },
}
