<script setup lang="ts">
import { QLEARNING as D } from '../../../course/decoders/part3'
const { explanation } = useCourseReplay()

const T = {
  loop: String.raw`s_0 \xrightarrow{\;a_0\;} (r_1, s_1) \xrightarrow{\;a_1\;} (r_2, s_2) \xrightarrow{\;a_2\;} \cdots`,
  ret: String.raw`G_t = r_{t+1} + \gamma\, r_{t+2} + \gamma^2 r_{t+3} + \cdots = \sum_{k=0}^{\infty} \gamma^k\, r_{t+k+1}, \qquad 0 \le \gamma < 1`,
  recursion: String.raw`G_t = r_{t+1} + \gamma\, G_{t+1}`,
  q: String.raw`Q^{\pi}(s, a) = \mathbb{E}\bigl[\, G_t \;\big|\; s_t = s,\; a_t = a,\; \text{then follow } \pi \,\bigr]`,
  greedy: String.raw`\pi(s) = \arg\max_{a} Q(s, a)`,
  bellman: String.raw`Q^{\ast}(s, a) = \mathbb{E}\Bigl[\, r + \gamma \max_{a'} Q^{\ast}(s', a') \,\Bigr]`,
  update: String.raw`Q(s, a) \;\leftarrow\; Q(s, a) + \alpha \Bigl( \underbrace{r + \gamma \max_{a'} Q(s', a')}_{\text{target}} - Q(s, a) \Bigr)`,
  epsilon: String.raw`a = \begin{cases} \text{a random action} & \text{with probability } \varepsilon \\ \arg\max_a Q(s, a) & \text{otherwise} \end{cases}`,
}
</script>

<template>
  <div>
    <CourseSection kind="theory" title="Learning without a teacher">
      <p>
        In the spiral lesson every example came with the right answer. The snake has no such teacher: nobody knows the correct move for each situation.
        It only gets points after moves, and has to discover which moves lead to points. That's <strong>reinforcement learning</strong>.
      </p>

      <h3>The loop: state, action, reward</h3>
      <p>
        An <strong>agent</strong> (the snake's brain) interacts with an <strong>environment</strong> (the game). At each time step <em>t</em> it sees a
        <strong>state</strong> <CourseTex expr="s_t" />, picks an <strong>action</strong> <CourseTex expr="a_t" />, and the environment answers with a
        <strong>reward</strong> <CourseTex expr="r_{t+1}" /> and the next state:
      </p>
      <CourseFormula :expr="T.loop" :decode="D.loop" />
      <table>
        <thead><tr><th /><th>in the snake</th></tr></thead>
        <tbody>
          <tr><td>state s</td><td>11 yes/no sensors: danger ahead/right/left, heading, apple direction</td></tr>
          <tr><td>action a</td><td>3 moves: straight, turn right, turn left</td></tr>
          <tr><td>reward r</td><td>+10 apple, −10 crash, +0.1 closer, −0.15 further</td></tr>
          <tr><td>episode</td><td>one game, until it crashes or starves</td></tr>
        </tbody>
      </table>

      <h3>The return: rewards now and later</h3>
      <p>
        A good move isn't the one with the best immediate reward: turning away from an apple to avoid a wall costs 0.15 now but keeps the game going.
        So the agent cares about the <strong>return</strong>, all future rewards, where each step further away counts a bit less, by the
        <strong>discount factor</strong> γ:
      </p>
      <CourseFormula :expr="T.ret" :decode="D.ret" />
      <p>
        With γ = 0.9, every step of delay multiplies a reward by 0.9: an apple eaten 10 moves later than another counts 0.9¹⁰ ≈ 35% as much. γ &lt; 1 also keeps the sum finite. Notice the return is recursive,
        which is the key to everything below:
      </p>
      <CourseFormula :expr="T.recursion" :decode="D.recursion" />

      <h3>Q-values</h3>
      <p>
        The <strong>Q-value</strong> of an action in a state is the return you can expect if you take that action now and play according to policy π afterwards:
      </p>
      <CourseFormula :expr="T.q" :decode="D.q" />
      <p>If we knew Q, playing well would be trivial, just pick the action with the highest Q-value (the <em>greedy</em> policy):</p>
      <CourseFormula :expr="T.greedy" :decode="D.greedy" />

      <h3>The Bellman equation</h3>
      <p>
        Apply the recursion <CourseTex expr="G_t = r_{t+1} + \gamma G_{t+1}" /> to the <em>best</em> possible play and you get the Bellman optimality equation.
        The value of a move is its reward plus the discounted value of the best move afterwards:
      </p>
      <CourseFormula :expr="T.bellman" :decode="D.bellman" />
      <p>
        This connects each Q-value to the next state's Q-values. Q-learning turns it into an update: after each move, nudge the current guess towards the
        right-hand side, the <strong>target</strong>, with step size α:
      </p>
      <CourseFormula :expr="T.update" :decode="D.update" />
      <p>
        At first all guesses are wrong, but the reward is real. The +10 of an apple first fixes the Q-value of the move right before it; next time, that
        value improves the target for the move before <em>that</em>, and so on. Value flows backwards from rewards, one step per visit. The corridor lab
        below shows it happening.
      </p>

      <h3>Exploration vs. exploitation</h3>
      <p>
        Always picking the best-known move means never finding out about better ones. <strong>ε-greedy</strong> mixes in random moves:
      </p>
      <CourseFormula :expr="T.epsilon" :decode="D.epsilon" />
      <p>The snake starts at ε = 1 (all random) and lowers it after every game; the next lesson has the exact schedule.</p>
    </CourseSection>

    <CourseSection kind="code" title="State and exploration in the snake">
      <p>The state: what the network gets to see, 11 numbers, each 0 or 1:</p>
      <CourseCode name="sensors" />
      <p>And ε-greedy, in a few lines:</p>
      <CourseCode name="epsilon" :highlight="['if (explore && random() < epsilon)', 'return { action: bestAction(qValues), explored: false }']" />
    </CourseSection>

    <CourseSection kind="lab" title="Watch value flow backwards">
      <p>
        A corridor of 7 cells with the apple on the right, and Q-learning with a plain table: one Q-value per cell and direction. Press <strong>Play 1 episode</strong>
        a few times and watch the update formula fill in. Each episode, the apple's value reaches one cell further left.
      </p>
      <CourseLabCorridor />
    </CourseSection>

    <CourseSection kind="replay" title="Bellman on a real snake move">
      <p>
        Back to the snake. For the selected move: the network's guess, the Bellman target (one real step plus the network's own estimate of what follows),
        and what really happened over the rest of the game, discounted. Change γ and watch all three respond.
      </p>
      <CourseReplay :focus="explanation ? { layers: [explanation.activations.length - 1], neuron: { layer: explanation.activations.length - 1, index: explanation.action } } : null" board-after />
      <CourseLabBellman />
    </CourseSection>
  </div>
</template>
