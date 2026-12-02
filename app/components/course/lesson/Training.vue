<script setup lang="ts">
import { TRAINING as D } from '../../../course/decoders/part2'
const T = {
  epoch: String.raw`\text{updates per epoch} = \left\lceil \frac{N}{B} \right\rceil = \left\lceil \frac{300}{32} \right\rceil = 10`,
  params: String.raw`\underbrace{2\cdot 32 + 32}_{96} + \underbrace{32 \cdot 32 + 32}_{1056} + \underbrace{32 \cdot 3 + 3}_{99} = 1251 \text{ parameters}`,
}
const loop = [
  ['Shuffle', 'put the examples in a new random order'],
  ['Batch', 'cut them into groups of B = 32'],
  ['Forward', 'run every example of the batch through the network'],
  ['Loss', 'compare each output with its target'],
  ['Backward', 'backpropagate, adding up the gradients of the batch'],
  ['Update', 'one gradient-descent step with the averaged gradient'],
  ['Repeat', 'next batch; after all batches, the next epoch'],
]
</script>

<template>
  <div>
    <CourseSection kind="theory" title="From one step to learning a dataset">
      <p>
        You now have every piece: a forward pass, a loss, backpropagation and an update. Training is running them in a loop over a dataset, again and again,
        until the loss stops going down. Before the snake (whose data comes from its own playing), let's see that loop on a classic supervised problem.
      </p>

      <h3>The spiral dataset</h3>
      <p>
        300 points in a plane, in 3 classes of 100, each class an arm of a spiral. The input is a point <CourseTex expr="(x, y)" />, the target is its class
        (0, 1 or 2). It's a famous test because the arms curl around each other: no straight line can separate them, so a network without hidden layers
        (one linear layer + softmax) can't solve it. Hidden layers with relu can, by bending many straight pieces into curves.
      </p>
      <p>The network in the lab: 2 inputs → 32 relu → 32 relu → 3 softmax, trained with cross-entropy.</p>
      <CourseFormula :expr="T.params" :decode="D.params" />

      <h3>Epochs, batches, shuffling</h3>
      <p>
        One <strong>epoch</strong> is one pass over the whole dataset. Each epoch is cut into <strong>batches</strong>, with one update per batch:
      </p>
      <CourseFormula :expr="T.epoch" :decode="D.epoch" />
      <p>Every epoch the data is <strong>shuffled</strong> first, so batches are different mixes each time, instead of, say, a batch with only class 0 pulling the weights one way and the next batch pulling them back.</p>
      <ol class="loop">
        <li v-for="[name, what] in loop" :key="name"><strong>{{ name }}</strong>: {{ what }}</li>
      </ol>

      <h3>Reading the curves</h3>
      <p>
        The <strong>loss</strong> should go down quickly at first, then flatten. Bumps are normal: that's the noise of mini-batches. A loss that grows means
        the learning rate is too big. <strong>Accuracy</strong> often moves in jumps, as more points fall on the right side of the boundaries.
      </p>
      <div class="callout warn">
        <span class="title">Training vs. new data</span>
        <p>
          Here we measure accuracy on the same points we train on. In real projects you keep a separate <em>test set</em>, because a big enough network can
          memorise its training data (overfitting) and still fail on new points. The snake doesn't have that problem in the same way: every game is new data.
        </p>
      </div>
    </CourseSection>

    <CourseSection kind="code" title="The training loop, as a test">
      <p>This is the project's own test for the spiral: shuffle, batches of 32, train, and demand more than 75% accuracy at the end.</p>
      <CourseCode name="spiralTraining" :highlight="['.sort(() => random() - 0.5)', 'net.train(shuffled.slice(i, i + 32), loss)', 'expect(accuracy()).toBeGreaterThan(0.75)']" />
    </CourseSection>

    <CourseSection kind="lab" title="Train a classifier, live">
      <p>
        Press <strong>Train</strong> and watch the background: every pixel is coloured by the class the network predicts there. These are its decision regions,
        and you can watch them bend around the spiral arms. The training runs in your browser with the project's own code.
      </p>
      <CourseLabSpiral />
      <p>Things to try:</p>
      <ul>
        <li><strong>No hidden layer</strong>: train it. The boundaries stay straight lines and the accuracy gets stuck around 43%. That's lesson 2's collapse argument, visible.</li>
        <li><strong>1 × 16</strong> vs <strong>2 × 32</strong>: in our runs, 1 × 16 reaches about 57% after 600 epochs and 2 × 32 over 80%. More neurons and layers, more bends.</li>
        <li>Learning rate 1.5: watch the loss curve jump around. Learning rate 0.05: it works, but slowly.</li>
      </ul>
    </CourseSection>
  </div>
</template>

<style scoped>
.loop li {
  margin-bottom: 2px;
}
</style>
