<script setup lang="ts">
import { DQN as D } from '../../../course/decoders/part3'
import { DEFAULT_DQN_OPTIONS } from '../../../../layers/neural/app/composables/useDQNAgent'

const { run } = useCourseReplay()

const T = {
  approx: String.raw`Q(s, a) \;\approx\; Q(s, a;\, \boldsymbol{\theta}) = \bigl[\text{network}_{\boldsymbol{\theta}}(s)\bigr]_a`,
  target: String.raw`y = \begin{cases} r & \text{if the game ended} \\ r + \gamma\, Q\bigl(s',\; \arg\max_{a'} Q(s', a';\, \boldsymbol{\theta});\; \boldsymbol{\theta}^{-}\bigr) & \text{otherwise} \end{cases}`,
  loss: String.raw`L(\boldsymbol{\theta}) = \frac{1}{B} \sum_{k=1}^{B} \tfrac12 \Bigl( Q\bigl(s_k, a_k;\, \boldsymbol{\theta}\bigr) - y_k \Bigr)^2`,
  vector: String.raw`\mathbf{t} = \bigl(Q(s, a_1),\; \dots,\; \underbrace{Q(s, a) + \operatorname{clip}(y - Q(s, a),\, -1,\, 1)}_{\text{only the action taken}},\; \dots,\; Q(s, a_m)\bigr)`,
  grad: String.raw`\frac{\partial L}{\partial Q(s, a')} = Q(s, a') - t_{a'} = 0 \quad \text{for every } a' \neq a`,
  double: String.raw`\mathbb{E}\bigl[\max_{a'} \hat{Q}(s', a')\bigr] \;\ge\; \max_{a'} \mathbb{E}\bigl[\hat{Q}(s', a')\bigr]`,
}

const options = computed(() => [
  ['network', run.value?.sizes.join(' → ') ?? '11 → 24 → 16 → 3', 'relu hidden layers, linear output: one Q-value per move'],
  ['learning rate η', '0.03', 'plain SGD (set in the dashboard\'s network builder)'],
  ['discount γ', String(DEFAULT_DQN_OPTIONS.gamma), 'a reward 10 moves further away counts 0.9¹⁰ ≈ 35%'],
  ['batch size B', String(DEFAULT_DQN_OPTIONS.batchSize), 'remembered moves per learning step'],
  ['replay memory', DEFAULT_DQN_OPTIONS.memorySize.toLocaleString('en-US'), 'moves remembered; a random old one makes room when full'],
  ['warm-up', String(DEFAULT_DQN_OPTIONS.warmup), 'moves collected before the first learning step'],
  ['target sync', `every ${DEFAULT_DQN_OPTIONS.targetSyncEvery}`, 'learning steps between copies θ⁻ ← θ'],
  ['ε schedule', `${DEFAULT_DQN_OPTIONS.epsilonStart} → ${DEFAULT_DQN_OPTIONS.epsilonEnd}, × ${DEFAULT_DQN_OPTIONS.epsilonDecay} per game`, 'see the lab below'],
])

const steps = [
  ['act', 'forward pass on the 11 sensors → 3 Q-values → ε-greedy move'],
  ['step', 'the game moves the snake and returns the reward and the new sensors'],
  ['remember', 'store (s, a, r, s′, done) in the replay memory'],
  ['learn', 'sample 32 moves, build their targets y, train on squared error (forward, backward, SGD step)'],
  ['sync', 'every 250 learning steps: copy the network into the target network'],
  ['game over', 'lower ε, record the score, start a new game'],
]
</script>

<template>
  <div>
    <CourseSection kind="theory" title="A network instead of a table">
      <p>
        The corridor had 7 states, so a table of Q-values worked. The snake's sensors have <CourseTex expr="2^{11} = 2048" /> combinations, and a table would
        still fit here. But it would have to learn every combination separately, from scratch. A neural network <em>generalises</em>: similar situations share
        weights, so learning about one helps with the others, and the same approach scales to inputs no table could hold, like the raw pixels of a screen.
        So we let a network <em>be</em> the Q-function, with all its weights collected in <CourseTex expr="\boldsymbol{\theta}" />:
      </p>
      <CourseFormula :expr="T.approx" :decode="D.approx" />
      <p>That's the snake network: 11 sensors in, 3 Q-values out. Everything from parts 1 and 2 applies; only the targets are new.</p>

      <h3>Turning Bellman into training examples</h3>
      <p>For a remembered move <CourseTex expr="(s, a, r, s', \text{done})" />, the Bellman equation says what <CourseTex expr="Q(s, a)" /> should have been. That becomes the regression target:</p>
      <CourseFormula :expr="T.target" :decode="D.target" />
      <p>and the loss over a batch is plain squared error, from lesson 4:</p>
      <CourseFormula :expr="T.loss" :decode="D.loss" />
      <p>
        Two details make this work with the network code from part 1, which wants a full target <em>vector</em>. We only observed what happened after action
        <em>a</em>, so we copy the network's own guesses for the other actions into the target vector:
      </p>
      <CourseFormula :expr="T.vector" :decode="D.vector" />
      <CourseFormula :expr="T.grad" :decode="D.grad" />
      <p>
        The other actions get exactly zero error, so backpropagation leaves them alone. And the correction is clipped to at most 1 point per step, so one
        surprising crash can't yank the weights around (it behaves much like the Huber loss used in the original DQN paper).
      </p>

      <h3>Three tricks that make it stable</h3>
      <p>
        <strong>Replay memory.</strong> Consecutive moves are almost identical; learning from them in order is like studying one page of a book fifty times.
        The agent stores every move and learns from a random batch of old ones, which makes the examples roughly independent, as gradient descent expects.
        Each move also gets reused many times.
      </p>
      <p>
        <strong>Target network.</strong> The target <CourseTex expr="y" /> uses the network's own estimate of the next state. If that came from the network being
        trained, every update would also move its own target, like chasing your shadow. So the targets come from a frozen copy <CourseTex expr="\boldsymbol{\theta}^{-}" />,
        synced every {{ DEFAULT_DQN_OPTIONS.targetSyncEvery }} learning steps.
      </p>
      <p>
        <strong>Double DQN.</strong> Taking the max over noisy estimates is biased upwards: the action that happens to be overestimated wins.
      </p>
      <CourseFormula :expr="T.double" :decode="D.double" />
      <p>So the network being trained <em>picks</em> the best next action (the argmax), and the target network <em>scores</em> it. Their errors don't line up, which removes most of the over-optimism.</p>

      <h3>The whole loop, every move</h3>
      <ol>
        <li v-for="[name, what] in steps" :key="name"><strong>{{ name }}</strong>: {{ what }}</li>
      </ol>
      <h3>The settings</h3>
      <table>
        <thead><tr><th>setting</th><th>value</th><th>why</th></tr></thead>
        <tbody>
          <tr v-for="[name, value, why] in options" :key="name"><td>{{ name }}</td><td class="num">{{ value }}</td><td>{{ why }}</td></tr>
        </tbody>
      </table>
    </CourseSection>

    <CourseSection kind="code" title="The agent">
      <p>Acting: one forward pass, then ε-greedy:</p>
      <CourseCode name="dqnAct" />
      <p>Learning: build the targets with Double DQN and the clip, then call the same <code>network.train</code> as the spiral classifier:</p>
      <CourseCode
        name="dqnLearn"
        :highlight="['const nextMove = bestAction(network.predict(nextState))', 'realValue += options.gamma * targetNetwork.predict(nextState)[nextMove]!', 'target[action]! += Math.max(-1, Math.min(1, realValue - target[action]!))', 'network.train(examples, loss)', 'targetNetwork.copyFrom(network)']"
      />
      <p>The replay memory is a plain array:</p>
      <CourseCode name="memory" />
      <p>And the defaults, straight from the file:</p>
      <CourseCode name="dqnOptions" />
    </CourseSection>

    <CourseSection kind="lab" title="The exploration schedule">
      <p>How fast should the agent stop exploring? Change the decay and floor and see when random moves become rare.</p>
      <CourseLabEpsilon />
    </CourseSection>

    <CourseSection kind="replay" title="Putting it all together">
      <p>
        This is everything from the course, running at once: sensors in, a forward pass, Q-values out, a move. Behind each move, a learning step on 32
        remembered moves with backpropagation and gradient descent. Step through the best game, and for any move open the
        <NuxtLink to="/learn">guided tour on the Learn page</NuxtLink> to see one move's learning step in detail, or watch a new snake learn from scratch on the
        <NuxtLink to="/">dashboard</NuxtLink>.
      </p>
      <CourseReplay />

      <div class="callout key">
        <span class="title">Where to go next</span>
        <ul>
          <li><strong>Optimizers</strong>: momentum and Adam, refinements of the SGD update from lesson 7.</li>
          <li><strong>Convolutional networks</strong>: layers that share weights across an image, so the snake could learn straight from the pixels.</li>
          <li><strong>Policy gradients and actor–critic</strong>: learning the policy directly instead of Q-values.</li>
          <li><strong>The original papers</strong>: Mnih et al., "Human-level control through deep reinforcement learning" (2015), and van Hasselt et al., "Deep Reinforcement Learning with Double Q-learning" (2016).</li>
        </ul>
      </div>
    </CourseSection>
  </div>
</template>
