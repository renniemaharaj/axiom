import { pairingScene } from '../../engine/education/classification-scenes';
import { picture, grid, hundredGrid, legDiagram, splitGrid, strip, table } from './illustrations';
import { classifyInteger } from '../../engine/education/number-classification';
import type { Question } from './assessment';

import { strandQuestions } from './strand-questions';

export interface AssessmentBank {
  practice: readonly Question[];
  test: readonly Question[];
  notation: readonly string[];
}

const integerChoices = ['Even', 'Odd', 'Prime', 'Composite', 'Square', 'Cube', 'Triangular', 'Perfect'];

function classification(value: number, explanation: string, concept: Question['concept']): Question {
  const result = classifyInteger(value);
  const applies = [
    result.even,
    !result.even,
    result.prime,
    result.composite,
    result.square !== undefined,
    result.cube !== undefined,
    result.triangular !== undefined,
    result.perfect,
  ];
  return {
    id: 'classify-' + value,
    kind: 'classification',
    prompt: 'Select every classification that applies to ' + value + '.',
    concept,
    options: integerChoices,
    correct: integerChoices.filter((_, index) => applies[index]),
    explanation,
    hint: 'Check remainders, integer powers and proper divisors separately.',
  };
}

export const assessments: Record<string, AssessmentBank> = {
  ...strandQuestions,
  numbers: {
    notation: ['natural', 'integer', 'number-line-model', 'negate', 'parity-labels'],
    practice: [
      {
        id: 'successor',
        kind: 'expression',
        prompt: 'What is the successor of 7?',
        expected: '8',
        explanation: 'The successor of 7 is 7 + 1, which is 8.',
        hint: 'Move one place to the right.',
        concept: 'zero-and-succession',
      },
      {
        illustration: picture('Seven counters grouped two at a time', pairingScene(7)),
        id: 'pairs',
        kind: 'choice',
        prompt: 'How many complete pairs can you make with seven objects?',
        options: ['2', '3', '4', '7'],
        correct: '3',
        explanation: 'Six objects make three pairs, leaving one object.',
        hint: 'Count two objects at a time.',
        concept: 'parity',
      },
      {
        id: 'left',
        kind: 'expression',
        prompt: 'Start at 1 and move 4 steps left. Where do you land?',
        expected: '-3',
        explanation: 'Moving left passes through 0, −1, −2 and −3.',
        hint: 'Left means decreasing the value.',
        concept: 'number-line',
      },
    ],
    test: [
      {
        id: 'zero',
        kind: 'choice',
        prompt: 'How many objects are in an empty collection?',
        options: ['0', '1', '−1', 'It varies'],
        correct: '0',
        explanation: 'Zero tells us an empty collection has no objects.',
        concept: 'zero-and-succession',
      },
      {
        id: 'odd',
        kind: 'choice',
        prompt: 'Which of the following numbers is odd?',
        options: ['12', '24', '37', '50'],
        correct: '37',
        explanation: '37 is odd because it leaves remainder 1 when divided by 2.',
        concept: 'parity',
      },
      {
        id: 'line',
        kind: 'expression',
        prompt: 'What integer is three steps left of zero?',
        expected: '-3',
        explanation: 'Three steps left of zero lands on −3.',
        concept: 'number-line',
      },
      {
        id: 'compare',
        kind: 'choice',
        prompt: 'Which integer is farther to the left on the number line?',
        options: ['−1', '−4', '0', '2'],
        correct: '−4',
        explanation: '−4 is the least of the four integers.',
        concept: 'integers',
      },
      {
        id: 'quantity',
        kind: 'choice',
        prompt: 'What does 6 represent in “six books”?',
        options: ['A position in line', 'A quantity', 'A comparison'],
        correct: 'A quantity',
        explanation: 'It counts the books in the collection.',
        concept: 'what-is-a-number',
      },
    ],
  },
  arithmetic: {
    notation: [
      'add',
      'subtract',
      'multiply',
      'divide',
      'equal',
      'less',
      'group',
      'fraction',
      'power',
      'root',
      'percent',
    ],
    practice: [
      {
        illustration: hundredGrid(75),
        id: 'fraction',
        kind: 'expression',
        prompt: 'What value does 75/100 represent?',
        expected: '3/4',
        explanation: 'Seventy-five hundredths simplifies to three quarters.',
        hint: 'Start with 75 over 100.',
        concept: 'fractions-decimals',
      },
      {
        id: 'rules',
        kind: 'choice',
        prompt: 'Which test shows that 126 is divisible by 9?',
        options: ['The last digit is even', 'The digit sum is 9', 'The last digit is 6'],
        correct: 'The digit sum is 9',
        explanation: '1 + 2 + 6 = 9, a multiple of nine.',
        hint: 'Try adding the digits.',
        concept: 'divisibility',
      },
      {
        id: 'power',
        kind: 'expression',
        prompt: 'Evaluate 2³.',
        expected: '8',
        explanation: '2 × 2 × 2 = 8.',
        hint: 'Use three copies of the base as factors.',
        concept: 'exponents',
      },
    ],
    test: [
      {
        id: 'symbols',
        kind: 'matching',
        prompt: 'Match each symbol to its meaning.',
        pairs: [
          { symbol: '≤', meaning: 'Less than or equal to' },
          { symbol: '=', meaning: 'Equal to' },
          { symbol: '√', meaning: 'Principal square root' },
        ],
        explanation:
          'The bar on ≤ allows equality, = states equal values, and √ selects the principal square root.',
        concept: 'notation',
      },
      {
        id: 'order',
        kind: 'expression',
        prompt: 'Evaluate 2 + 3 × 4.',
        expected: '14',
        explanation: 'Multiply 3 by 4 before adding 2.',
        concept: 'precedence',
      },
      classification(
        18,
        '18 is even, composite, and has factor pairs 1 × 18, 2 × 9 and 3 × 6.',
        'factors',
      ),
      {
        id: 'root',
        kind: 'expression',
        prompt: 'Find the square root of 49.',
        expected: '7',
        explanation: '7 is nonnegative and 7² = 49.',
        concept: 'radicals',
      },
      {
        id: 'prime',
        kind: 'choice',
        prompt: 'Which number is prime?',
        options: ['0', '1', '2', '9'],
        correct: '2',
        explanation: '2 has exactly two positive divisors, 1 and 2.',
        concept: 'primes',
      },
    ],
  },
  'number-systems': {
    notation: ['natural', 'integer', 'rational', 'real', 'complex', 'member', 'imaginary-unit'],
    practice: [
      classification(
        0,
        'Zero is even, 0² and 0³ are both zero, and a triangle with zero rows has zero dots.',
        'perfect-powers',
      ),
      classification(
        28,
        '28 is even, composite and triangular with 7 rows. Its proper divisors 1, 2, 4, 7 and 14 add to 28.',
        'number-patterns',
      ),
      {
        id: 'places',
        kind: 'choice',
        prompt: 'Which set includes both rational and irrational numbers?',
        options: ['Integers', 'Natural numbers', 'Real numbers'],
        correct: 'Real numbers',
        explanation: 'The real numbers form the entire number line.',
        concept: 'real-numbers',
      },
    ],
    test: [
      {
        id: 'ratio',
        kind: 'choice',
        prompt: 'Which number is irrational?',
        options: ['√2', '1/2', '−3', '0.125'],
        correct: '√2',
        explanation: '√2 cannot be written as a ratio of integers. Each of the other choices can.',
        concept: 'irrational-numbers',
      },
      classification(
        -8,
        '−8 is even and is the cube of −2. Prime and composite apply to integers greater than 1.',
        'perfect-powers',
      ),
      {
        id: 'unit',
        kind: 'choice',
        prompt: 'What is the square of the imaginary unit i?',
        options: ['−1', '0', '1', 'i'],
        correct: '−1',
        explanation: 'The imaginary unit i is defined so that i² = −1.',
        concept: 'complex-numbers',
      },
      {
        id: 'perfect',
        kind: 'expression',
        prompt: 'Find the sum of the proper positive divisors of 6.',
        expected: '6',
        explanation: '1 + 2 + 3 = 6, so 6 is perfect.',
        concept: 'number-patterns',
      },
      {
        id: 'rational',
        kind: 'choice',
        prompt: 'Which observation proves that 0.125 is rational?',
        options: ['It equals 1/8', 'It is negative', 'It is an integer'],
        correct: 'It equals 1/8',
        explanation: '1 and 8 are integers, and the denominator is nonzero.',
        concept: 'rational-numbers',
      },
    ],
  },
  algebra: {
    notation: ['variable', 'equal', 'group', 'multiply'],
    practice: [
      {
        illustration: strip(
          [4, 3],
          ['x', '3'],
          'A length of seven units, split into an unknown length and three units',
        ),
        id: 'balance',
        kind: 'expression',
        prompt: 'Find x when x + 3 = 7.',
        expected: '4',
        explanation: 'Subtracting 3 on both sides leaves x = 4.',
        hint: 'Undo the addition.',
        concept: 'algebra-expressions',
      },
      {
        id: 'cut-product',
        kind: 'choice',
        concept: 'algebra-area',
        prompt: 'Which sum counts all the tiles, one coloured rectangle at a time?',
        illustration: splitGrid(2, 4, 1),
        options: ['2 × 4 + 1', '2 × 4 + 2 × 1', '4 + 1'],
        correct: '2 × 4 + 2 × 1',
        hint: 'Trace the narrow piece from top to bottom.',
        explanation:
          'Both pieces have two rows. A cut separates the areas without removing a row from either piece.',
      },
    ],
    test: [
      {
        id: 'expand',
        kind: 'manipulation',
        prompt: 'Use a transformation to expand the product.',
        initial: '2(x+3)',
        expected: '2x+2*3',
        actions: [{ label: 'Distribute the 2', rule: 'distribute' }],
        explanation: 'The factor 2 multiplies both terms inside the group.',
        concept: 'algebra-area',
      },
      {
        id: 'solve',
        kind: 'expression',
        prompt: 'Find x when 3x = 12.',
        expected: '4',
        explanation: 'Dividing both sides by 3 gives x = 4.',
        concept: 'algebra-expressions',
      },
    ],
  },
  functions: {
    notation: ['variable', 'equal'],
    practice: [
      {
        id: 'evaluate',
        kind: 'expression',
        prompt: 'For y = 2x + 1, find y when x = 1.',
        expected: '3',
        explanation: 'Substituting 1 gives 2 × 1 + 1 = 3.',
        hint: 'Replace x with 1.',
        concept: 'coordinates-graphs',
      },
    ],
    test: [
      {
        id: 'plot',
        kind: 'graph',
        prompt: 'Plot the point with x = 2 on y = 2x + 1.',
        expression: '2x+1',
        expectedX: 2,
        explanation: 'The function gives 5 at x = 2, so plot (2, 5).',
        concept: 'coordinates-graphs',
      },
      {
        id: 'axes',
        kind: 'choice',
        prompt: 'Which coordinate gives the vertical position?',
        options: ['x', 'y'],
        correct: 'y',
        explanation: 'The y coordinate is the vertical position.',
        concept: 'coordinates-graphs',
      },
      {
        id: 'repeated-input',
        kind: 'choice',
        concept: 'coordinates-graphs',
        prompt: 'These readings are exact. Could all three belong to one function of x?',
        illustration: table(
          'Measured pairs',
          ['Input x', 'Output y'],
          [
            ['1', '4'],
            ['2', '4'],
            ['1', '5'],
          ],
        ),
        options: ['Yes: two inputs may give four.', 'No: one input has two outputs.'],
        correct: 'No: one input has two outputs.',
        explanation:
          'Repeating an output is allowed. The conflict is in the rows for input one: a function must assign it just one output.',
      },
    ],
  },
  geometry: {
    notation: ['power', 'root', 'multiply'],
    practice: [
      {
        illustration: grid(3, 5),
        id: 'area',
        kind: 'expression',
        prompt: 'Find the area of a 3 by 5 rectangle.',
        expected: '15',
        explanation: '3 × 5 = 15 square units.',
        hint: 'Multiply the side lengths.',
        concept: 'shapes-measurements',
      },
    ],
    test: [
      {
        id: 'build',
        kind: 'construction',
        prompt: 'Construct a rectangle with area 12 and perimeter 14.',
        area: 12,
        perimeter: 14,
        explanation: 'A 3 by 4 rectangle has area 12 and perimeter 14. Either orientation works.',
        concept: 'shapes-measurements',
      },
      {
        id: 'hypotenuse',
        kind: 'expression',
        prompt: 'Find the hypotenuse of a right triangle with legs 6 and 8.',
        expected: '10',
        explanation: 'The sum of the leg squares is 100, whose principal square root is 10.',
        concept: 'pythagoras',
      },
    ],
  },
  trigonometry: {
    notation: ['sin', 'cos', 'tan', 'degrees', 'radians'],
    practice: [
      {
        illustration: legDiagram(1),
        id: 'sides',
        kind: 'choice',
        prompt: 'Which side is opposite a right angle?',
        options: ['Hypotenuse', 'The shorter leg', 'The adjacent leg'],
        correct: 'Hypotenuse',
        explanation: 'The hypotenuse always lies across from the right angle.',
        hint: 'Look across the triangle from the right angle.',
        concept: 'right-triangle',
      },
    ],
    test: [
      {
        id: 'sine',
        kind: 'expression',
        prompt: 'Find the sine of an angle whose opposite leg is 3 and hypotenuse is 5.',
        expected: '3/5',
        explanation: 'Sine is opposite leg divided by hypotenuse.',
        concept: 'trig-expressions',
      },
      {
        id: 'tangent',
        kind: 'choice',
        prompt: 'Which ratio gives the tangent of an acute angle?',
        options: ['Opposite / adjacent', 'Adjacent / hypotenuse', 'Opposite / hypotenuse'],
        correct: 'Opposite / adjacent',
        explanation: 'Tangent divides the opposite leg by the adjacent leg.',
        concept: 'trig-expressions',
      },
    ],
  },
  advanced: {
    notation: ['equal', 'or', 'shift-left', 'shift-right', 'normalize'],
    practice: [
      {
        id: 'shift',
        kind: 'expression',
        prompt: 'What is 240 after a two-place left shift?',
        expected: '2.4',
        explanation: 'A left shift of two places divides by 100.',
        hint: 'Use a power of ten.',
        concept: 'axiom-notation',
      },
    ],
    test: [
      {
        id: 'preserve',
        kind: 'expression',
        prompt: 'Evaluate the normalized product 100 × 60 with a pending two-place left shift.',
        expected: '60',
        explanation: 'Multiply to get 6000, then divide by 100 to get 60.',
        concept: 'axiom-notation',
      },
      {
        id: 'branches',
        kind: 'choice',
        prompt: 'What can a new branch represent?',
        options: ['An alternative sequence of steps', 'A different value for a fixed expression'],
        correct: 'An alternative sequence of steps',
        explanation: 'Separate branches can preserve different paths from the same expression.',
        concept: 'symbolic-transformations',
      },
    ],
  },
};
