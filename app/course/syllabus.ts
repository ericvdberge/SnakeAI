/**
 * The course: "Neural networks from scratch, explained with a snake".
 * Each lesson's body lives in app/components/course/lesson/<Name>.vue; this file holds the outline
 * and the quiz questions (checked by tests/course.test.ts).
 */

export interface QuizQuestion {
  question: string
  options: string[]
  /** Index of the right option. */
  answer: number
  /** How to work it out, in plain words, without giving the answer away. */
  hint: string
  /** Shown after answering: why the right answer is right. */
  explanation: string
}

export interface Lesson {
  slug: string
  title: string
  /** One line for the syllabus. */
  summary: string
  minutes: number
  /** "After this lesson you can…" */
  objectives: string[]
  quiz: QuizQuestion[]
}

export interface CourseModule {
  title: string
  lessons: Lesson[]
}

export const COURSE: CourseModule[] = [
  {
    title: 'Start here',
    lessons: [
      {
        slug: 'math',
        title: 'How to read the math',
        summary: 'Every symbol in this course, translated into JavaScript. Formulas are just very short code.',
        minutes: 20,
        objectives: [
          'Read subscripts, vectors, matrices, Σ, ∂ and the Greek letters as code',
          'Decode any formula in five steps: name it, name the symbols, find the loops, plug in numbers, write the code',
          'Use the "Decode" button that every formula in this course has',
        ],
        quiz: [
          {
            question: 'In code, what is x₃ (x with a small 3)?',
            options: ['x * 3', 'x ** 3', 'x[2]: the third item, because maths starts counting at 1', 'x[3]'],
            answer: 2,
            hint: `A small number written below a letter is an index into a list. Remember: maths counts 1, 2, 3, …, and JavaScript counts 0, 1, 2, …`,
            explanation: 'A subscript is an array index. Maths counts from 1, code from 0, so x₃ is x[2].',
          },
          {
            question: 'What is the value of Σ from i = 1 to 4 of i? (the sum of i for i = 1, 2, 3, 4)',
            options: ['4', '10', '24', '1234'],
            answer: 1,
            hint: `Σ is a for-loop that adds. Write it out: let total = 0; for i from 1 to 4: total += i.`,
            explanation: 'Σ adds up the expression for every i: 1 + 2 + 3 + 4 = 10.',
          },
          {
            question: 'In this course, what does a⁽²⁾ (a with a small (2) on top, in brackets) mean?',
            options: ['a squared', 'a times 2', 'the outputs of layer 2', 'the second derivative of a'],
            answer: 2,
            hint: `Look closely at the brackets. A plain small 2 means "squared", but a small number in brackets is a label, like a name tag.`,
            explanation: 'A superscript in brackets is a label for the layer: a⁽²⁾ is activations[2]. A plain superscript (a²) would be a power.',
          },
        ],
      },
    ],
  },
  {
    title: 'Part 1 · The forward pass',
    lessons: [
      {
        slug: 'neuron',
        title: 'The artificial neuron',
        summary: 'A weighted sum plus a bias, passed through an activation.',
        minutes: 12,
        objectives: [
          'Write a neuron as z = w·x + b and a = f(z)',
          'Explain what the weights and the bias do, and why a neuron draws a line (hyperplane)',
          'Compute a real neuron of the snake network by hand',
        ],
        quiz: [
          {
            question: 'A neuron has weights w = (2, −1), bias b = 0.5 and inputs x = (1, 3). What is its sum z?',
            options: ['−0.5', '0.5', '−1.5', '5.5'],
            answer: 0,
            hint: `Multiply each weight with the input in the same position (2 × 1, then −1 × 3), add those two results, then add the bias 0.5.`,
            explanation: 'z = 2·1 + (−1)·3 + 0.5 = 2 − 3 + 0.5 = −0.5.',
          },
          {
            question: 'What does the bias b let a neuron do?',
            options: [
              'Learn faster',
              'Shift its decision boundary away from the origin, so it can be active even when all inputs are 0',
              'Ignore inputs that are 0',
              'Turn negative sums positive',
            ],
            answer: 1,
            hint: `Think about what happens when every input is 0: the sum is then only the bias. Which option describes something the bias makes possible?`,
            explanation: 'Without b the hyperplane w·x = 0 always passes through the origin. With b it can move: z = b even when every input is 0.',
          },
          {
            question: 'In the snake network, the first hidden layer has 24 neurons and 11 inputs. How many weights and biases does that layer have?',
            options: ['24 weights, 11 biases', '35 parameters', '264 weights and 24 biases', '11 weights and 24 biases'],
            answer: 2,
            hint: `Each neuron needs one weight for every input: 24 neurons × 11 inputs. And each neuron has exactly one bias.`,
            explanation: 'Every one of the 24 neurons has one weight per input (24 × 11 = 264) and one bias (24).',
          },
        ],
      },
      {
        slug: 'activations',
        title: 'Activation functions',
        summary: 'Why networks need non-linearity: relu, sigmoid, tanh, softmax and their derivatives.',
        minutes: 15,
        objectives: [
          'Prove that stacking layers without activations collapses into one linear layer',
          'Know relu, sigmoid, tanh, linear and softmax, and their derivatives',
          'Explain the softmax "subtract the max" trick and its Jacobian',
        ],
        quiz: [
          {
            question: 'Why do we need a non-linear activation function between layers?',
            options: [
              'To make the network faster',
              'Without it, any number of layers is equivalent to a single linear layer',
              'To keep the weights small',
              'Because computers cannot multiply negative numbers',
            ],
            answer: 1,
            hint: `Try it with plain numbers: if layer 1 doubles a number and layer 2 triples it, the two together just multiply by 6, which is one layer again. What breaks that?`,
            explanation: 'W₂(W₁x + b₁) + b₂ = (W₂W₁)x + (W₂b₁ + b₂): still just one matrix and one bias. Only a non-linearity in between lets the network represent curves.',
          },
          {
            question: 'What is the derivative of relu at z = 3, and at z = −2?',
            options: ['3 and 0', '1 and 0', '1 and −1', '0 and 1'],
            answer: 1,
            hint: `relu is max(0, z). Draw it: flat at 0 on the left, a 45° line on the right. The derivative is the steepness of that line at the point.`,
            explanation: 'relu(z) = max(0, z) has slope 1 for positive z and 0 for negative z. That is why an inactive relu neuron passes no gradient back.',
          },
          {
            question: 'sigmoid(z) = 0.8. What is its derivative there?',
            options: ['0.8', '0.2', '0.16', '0.64'],
            answer: 2,
            hint: `The slope of sigmoid is output × (1 − output). Fill in the output 0.8.`,
            explanation: 'σ′(z) = σ(z)(1 − σ(z)) = 0.8 × 0.2 = 0.16. You only need the output, not z itself.',
          },
        ],
      },
      {
        slug: 'forward',
        title: 'Layers and the forward pass',
        summary: 'Layers as matrices: z = Wx + b, shapes, parameters and initialisation.',
        minutes: 15,
        objectives: [
          'Write a layer as a matrix-vector product and check the shapes',
          'Trace the snake network 11 → 24 → 16 → 3 and count its 739 parameters',
          'Explain why weights start small and random (He initialisation)',
        ],
        quiz: [
          {
            question: 'A layer maps 24 inputs to 16 neurons. What shape is W, and what shape is z = Wx + b?',
            options: ['W: 24 × 16, z: 24', 'W: 16 × 24, z: 16', 'W: 16 × 16, z: 24', 'W: 24 × 24, z: 16'],
            answer: 1,
            hint: `A matrix has one row per neuron and one column per input. The result has one number per neuron.`,
            explanation: 'One row per neuron (16), one column per input (24). Multiplying a 16 × 24 matrix with a 24-vector gives a 16-vector.',
          },
          {
            question: 'Why can\'t all weights start at 0?',
            options: [
              'Because 0 is not a valid weight',
              'All neurons in a layer would compute the same thing and get the same gradient, so they would never become different',
              'It would make the loss infinite',
              'It would make the network too slow',
            ],
            answer: 1,
            hint: `If all neurons start exactly the same, they compute the same thing and get the same correction. Will they ever become different?`,
            explanation: 'Identical neurons get identical updates (symmetry). Random starting weights break the symmetry so each neuron can learn something different.',
          },
          {
            question: 'The forward pass of the snake network gives 3 numbers. What are they?',
            options: ['Probabilities of each move', 'The Q-value of each move: expected future reward', 'The x, y position of the apple', 'The sensor values'],
            answer: 1,
            hint: `Look at the snake's output layer: one number per move (straight, right, left). What do those numbers stand for?`,
            explanation: 'The output layer is linear and gives one Q-value per move (straight, right, left): how many points the move should bring from now on.',
          },
        ],
      },
      {
        slug: 'loss',
        title: 'Loss functions',
        summary: 'Measuring wrongness: squared error, cross-entropy, and their gradients.',
        minutes: 12,
        objectives: [
          'Compute squared error and its gradient ∂L/∂y = y − t',
          'Compute cross-entropy and derive softmax + cross-entropy gradient p − onehot',
          'Tell loss (for learning) from accuracy (for people)',
        ],
        quiz: [
          {
            question: 'Squared error L = ½(y − t)². The output is y = 3 and the target t = 5. What is ∂L/∂y?',
            options: ['2', '−2', '4', '−4'],
            answer: 1,
            hint: `The slope of ½(y − t)² is simply y − t. Fill in y = 3 and t = 5.`,
            explanation: '∂L/∂y = y − t = 3 − 5 = −2. Negative means "increase y to lower the loss".',
          },
          {
            question: 'A classifier gives the correct class probability 0.5. What is the cross-entropy loss?',
            options: ['0.5', '0.69', '1', '2'],
            answer: 1,
            hint: `Cross-entropy is −ln(p). Calculate ln(0.5) on a calculator (it's about −0.69), then flip the sign.`,
            explanation: 'L = −ln(0.5) ≈ 0.69. At p = 1 the loss is 0; as p → 0 the loss goes to infinity.',
          },
          {
            question: 'With softmax followed by cross-entropy, what is ∂L/∂z for the correct class?',
            options: ['p', 'p − 1', '−1/p', '1 − p'],
            answer: 1,
            hint: `The lesson shows that softmax and cross-entropy together give 'predicted probability minus the truth'. For the correct class, the truth is 1.`,
            explanation: 'The −1/p of cross-entropy and the Jacobian of softmax combine into p − onehot: p − 1 for the correct class and p for the others.',
          },
        ],
      },
    ],
  },
  {
    title: 'Part 2 · Learning',
    lessons: [
      {
        slug: 'gradients',
        title: 'Derivatives and the chain rule',
        summary: 'Partial derivatives, gradients, the chain rule and gradient checking.',
        minutes: 15,
        objectives: [
          'Compute a derivative numerically with a central difference',
          'Apply the chain rule through a neuron: ∂L/∂w = ∂L/∂a · ∂a/∂z · ∂z/∂w',
          'Verify analytic gradients with a numerical gradient check',
        ],
        quiz: [
          {
            question: 'z = w·x with x = 3. What is ∂z/∂w?',
            options: ['w', '3', '1', '0'],
            answer: 1,
            hint: `Ask: if w goes up by 1, how much does z = w · 3 go up?`,
            explanation: 'z changes by x for every unit change of w, so ∂z/∂w = x = 3.',
          },
          {
            question: 'a = f(z), z = w·x, L = loss(a). Which is the chain rule for ∂L/∂w?',
            options: ['∂L/∂a + ∂a/∂z + ∂z/∂w', '∂L/∂a · ∂a/∂z · ∂z/∂w', '∂L/∂w = ∂L/∂a', '∂L/∂a / ∂z/∂w'],
            answer: 1,
            hint: `In a chain, effects multiply: a change in w changes z, that changes a, that changes L. Which option multiplies the three?`,
            explanation: 'Effects multiply along a chain: how L changes with a, times how a changes with z, times how z changes with w.',
          },
          {
            question: 'Why use (f(x + ε) − f(x − ε)) / 2ε instead of (f(x + ε) − f(x)) / ε?',
            options: ['It is faster', 'Its error shrinks with ε² instead of ε, so it is much more accurate', 'It works for negative x', 'There is no difference'],
            answer: 1,
            hint: `The lesson's Taylor-series step shows which errors cancel out when you nudge both ways. Which option says the error gets much smaller?`,
            explanation: 'The central difference cancels the first error term of the Taylor expansion, so its error is O(ε²) instead of O(ε).',
          },
        ],
      },
      {
        slug: 'backprop',
        title: 'Backpropagation',
        summary: 'The chain rule, organised layer by layer: δ, ∂L/∂W = δaᵀ and Wᵀδ.',
        minutes: 20,
        objectives: [
          'Derive δ = ∂L/∂a ⊙ f′(z), ∂L/∂W = δ aᵀ, ∂L/∂b = δ and ∂L/∂x = Wᵀ δ',
          'Follow the real backward pass of one snake move, layer by layer',
          'Explain why backprop costs about as much as one forward pass',
        ],
        quiz: [
          {
            question: 'In a layer, δ = ∂L/∂z is (0.5, 0) and the inputs are a = (2, 4). What is the gradient of the first neuron\'s weights?',
            options: ['(0.5, 0)', '(1, 2)', '(2, 4)', '(0, 0)'],
            answer: 1,
            hint: `The gradient of a weight is δ of its neuron times the input it multiplies. For neuron 1: 0.5 × 2 and 0.5 × 4.`,
            explanation: '∂L/∂W = δ aᵀ, so row 1 is δ₁ · a = 0.5 · (2, 4) = (1, 2). The second neuron (δ = 0) gets no gradient at all.',
          },
          {
            question: 'Which formula passes the error on to the previous layer?',
            options: ['W δ', 'Wᵀ δ', 'δ aᵀ', 'δ ⊙ a'],
            answer: 1,
            hint: `Each input fed every neuron through one weight, so its blame is a sum over the neurons. That's the transposed matrix (ᵀ) times δ.`,
            explanation: 'Each input fed every neuron through one weight, so its blame is Σₙ δₙ Wₙᵢ: the transposed matrix times δ.',
          },
          {
            question: 'A relu neuron output 0 for this example. What happens to the gradients of its incoming weights?',
            options: ['They are doubled', 'They are 0: relu′ is 0 there, so δ is 0', 'They are 1', 'They become negative'],
            answer: 1,
            hint: `δ = (gradient from above) × (slope of relu). What is relu's slope where its output is 0?`,
            explanation: 'δ = ∂L/∂a · relu′(z) and relu′(z) = 0 for z < 0, so nothing flows through an inactive neuron.',
          },
        ],
      },
      {
        slug: 'descent',
        title: 'Gradient descent',
        summary: 'Stepping downhill: θ ← θ − η∇L, learning rates and mini-batches.',
        minutes: 12,
        objectives: [
          'Apply the update θ ← θ − η∇L',
          'Recognise a learning rate that is too small, good, or too large (divergence)',
          'Explain mini-batch SGD and why gradients are averaged',
        ],
        quiz: [
          {
            question: 'A weight is 0.5, its gradient is 2 and the learning rate is 0.1. What is the weight after one step?',
            options: ['0.7', '0.3', '0.48', '0.1'],
            answer: 1,
            hint: `New weight = old weight − learning rate × gradient: 0.5 − 0.1 × 2.`,
            explanation: 'w ← w − η · g = 0.5 − 0.1 · 2 = 0.3. We step against the gradient, downhill.',
          },
          {
            question: 'The loss jumps up and down and grows every step. What is the most likely cause?',
            options: ['The learning rate is too small', 'The learning rate is too large', 'The network has too few layers', 'The data is shuffled'],
            answer: 1,
            hint: `Too big a step overshoots the bottom of the valley and lands higher up on the other side. Which setting controls the step size?`,
            explanation: 'Too big a step overshoots the valley, landing higher on the other side, again and again: it diverges.',
          },
          {
            question: 'Why average the gradient over a mini-batch instead of using one example?',
            options: ['It is required by the chain rule', 'One example gives a noisy direction; the average is a better estimate of the true gradient', 'It makes the network bigger', 'It removes the need for a learning rate'],
            answer: 1,
            hint: `One example is like asking one person for directions; a batch is asking 32 and averaging. Which answer says the average is more reliable?`,
            explanation: 'The average of B example gradients has much less noise, yet is far cheaper than using the whole dataset.',
          },
        ],
      },
      {
        slug: 'training',
        title: 'Training on data',
        summary: 'Epochs, batches and shuffling: train a classifier on the spiral dataset, live.',
        minutes: 15,
        objectives: [
          'Write the training loop: shuffle, batch, forward, loss, backward, update',
          'Read loss and accuracy curves',
          'Watch a network carve a non-linear decision boundary',
        ],
        quiz: [
          {
            question: 'The spiral dataset has 300 points and the batch size is 32. How many weight updates are in one epoch?',
            options: ['1', '10', '32', '300'],
            answer: 1,
            hint: `Divide 300 by 32 and round up: the last batch is smaller, but it still counts.`,
            explanation: 'One epoch is one pass over all 300 points in batches of 32: ⌈300 / 32⌉ = 10 updates.',
          },
          {
            question: 'Why shuffle the data every epoch?',
            options: ['To make the dataset bigger', 'So batches are different mixes each time and the updates don\'t follow the same order', 'To change the labels', 'It is not useful'],
            answer: 1,
            hint: `Picture the data sorted by class: the first batches would be all class 0, then all class 1, and so on. What does shuffling prevent?`,
            explanation: 'In order, a batch might hold only one class, pulling the network back and forth. Shuffling gives every batch a fair mix.',
          },
          {
            question: 'Why can\'t a network without hidden layers solve the spiral?',
            options: ['It has no bias', 'It can only draw straight boundaries between classes, and the spiral arms curl around each other', 'It is too slow', 'Softmax does not work without hidden layers'],
            answer: 1,
            hint: `Without hidden layers the network is one linear layer, and lesson 2 showed what linear layers can draw. Can a straight line separate spiral arms?`,
            explanation: 'One linear layer + softmax gives linear decision boundaries. Hidden layers with activations bend them.',
          },
        ],
      },
    ],
  },
  {
    title: 'Part 3 · Learning to play',
    lessons: [
      {
        slug: 'qlearning',
        title: 'Reinforcement learning and Q-values',
        summary: 'States, actions, rewards, the discounted return and the Bellman equation.',
        minutes: 18,
        objectives: [
          'Describe the agent–environment loop: state, action, reward, next state',
          'Compute a discounted return and explain γ',
          'Use the Bellman equation Q(s, a) = r + γ maxₐ′ Q(s′, a′) and the Q-learning update',
        ],
        quiz: [
          {
            question: 'Rewards 1, 1, 10 arrive over three steps with γ = 0.9. What is the return G?',
            options: ['12', '1 + 0.9 + 8.1 = 10', '1 + 0.9 + 0.81 = 2.71', '11.9'],
            answer: 1,
            hint: `Multiply each reward by γ to the power of its step number (starting at 0): 1 × 1, then 1 × 0.9, then 10 × 0.9 × 0.9. Add them.`,
            explanation: 'G = r₀ + γr₁ + γ²r₂ = 1 + 0.9·1 + 0.81·10 = 1 + 0.9 + 8.1 = 10.',
          },
          {
            question: 'What does Q(s, a) mean?',
            options: ['The reward of action a', 'The expected return after taking action a in state s and then playing well', 'The probability of action a', 'The number of times a was chosen'],
            answer: 1,
            hint: `Q looks further ahead than the next reward. Which option includes everything that follows?`,
            explanation: 'Q looks ahead: not just the next reward, but everything that follows, discounted.',
          },
          {
            question: 'With γ = 0 the agent…',
            options: ['Plans far ahead', 'Only cares about the very next reward', 'Never learns', 'Explores forever'],
            answer: 1,
            hint: `With γ = 0, every future reward is multiplied by 0. What's left?`,
            explanation: 'Q(s, a) = r + 0 · (…) = r. Close to 1, far-away apples count almost as much as near ones.',
          },
        ],
      },
      {
        slug: 'dqn',
        title: 'Deep Q-learning: the snake agent',
        summary: 'A network as the Q-function, replay memory, ε-greedy, target networks, Double DQN.',
        minutes: 20,
        objectives: [
          'Turn the Bellman equation into a regression target for a network',
          'Explain replay memory, ε-greedy exploration and the target network',
          'Read the full snake training loop and its hyper-parameters',
        ],
        quiz: [
          {
            question: 'Why does the agent learn from random moves out of its replay memory instead of only the latest move?',
            options: ['To save memory', 'Consecutive moves are very similar (correlated); random samples are more varied and stabilise learning', 'Old moves have higher rewards', 'It is required by ε-greedy'],
            answer: 1,
            hint: `Consecutive moves of the snake look almost the same. Why might learning from 32 nearly identical moves be a problem?`,
            explanation: 'Gradient descent assumes roughly independent examples. A random mix from memory breaks the correlation between consecutive moves.',
          },
          {
            question: 'Why does only the Q-value of the action that was taken get an error?',
            options: ['The other outputs are always right', 'We only observed what happened after that action; for the others we have no new information', 'To make training faster', 'Because softmax is used'],
            answer: 1,
            hint: `We only saw what happened after the move that was actually made. What do we know about the moves we didn't make?`,
            explanation: 'The target vector copies the network\'s own guesses for the other actions, so their error (and gradient) is exactly 0.',
          },
          {
            question: 'What is the target network for?',
            options: ['To play the game', 'A slowly updated copy that computes the targets, so the network isn\'t chasing a target that moves with every update', 'To store the replay memory', 'To choose random moves'],
            answer: 1,
            hint: `If the network that is being trained also made its own targets, the targets would move every time it learned. What does a frozen copy solve?`,
            explanation: 'If the same network computed the targets, every update would also move the target. A frozen copy, synced every 250 updates, keeps it steady.',
          },
        ],
      },
    ],
  },
]

export const LESSONS: Lesson[] = COURSE.flatMap(m => m.lessons)

export function lessonBySlug(slug: string): Lesson | undefined {
  return LESSONS.find(l => l.slug === slug)
}
