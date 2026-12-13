import { grid, line, table } from '../learning/illustrations';
import { parse } from '../../engine/mathematics/expression';
import { formula, text } from './content';
import {
  applies,
  type ReferenceBlock,
  type ReferenceDefinition,
  type ReferenceObjective,
} from './model';

const origin: ReferenceObjective = {
  prompt: 'Use the origin control to set the position to zero.',
  position: 0,
  action: 'origin',
  observation: 'Zero locates the origin and can represent an empty collection.',
};

const increment: ReferenceObjective = {
  prompt: 'Use +1 to move from zero to one.',
  position: 1,
  action: 'increment',
  observation: 'The successor of zero is one.',
};

const three: ReferenceObjective = {
  prompt: 'Construct three on the number line.',
  position: 3,
  observation: 'Three is the result of taking three successors from zero.',
};

const returnToZero: ReferenceObjective = {
  prompt: 'Return to zero.',
  position: 0,
  control: 'origin',
  observation: 'Three −1 moves undo three +1 moves.',
};

const negative: ReferenceObjective = {
  prompt: 'Use −1 from zero to find its predecessor.',
  position: -1,
  action: 'decrement',
  observation: 'The predecessor of zero lies outside the natural numbers. It is an integer.',
};

const foundingIds = [
  'what-is-a-number',
  'zero-and-succession',
  'number-line',
  'integers',
  'number-systems',
];

function foundation(
  definition: Omit<ReferenceDefinition, 'standalonePresentation'>,
): ReferenceDefinition {
  return {
    standalonePresentation: 'canvas',
    example: 'number-line',
    standaloneWidth: 354,
    applicability: (parent) =>
      parent.item.kind === 'spatial' && parent.item.spec.kind === 'number-line' ? applies : undefined,
    related: [
      ...foundingIds.filter((id) => id !== definition.id),
      'integer-operations',
      'triangle-classification',
    ],
    ...definition,
  };
}

const quantity = (initial: number): ReferenceBlock => ({ kind: 'quantity', initial });

export const foundationReferences = [
  foundation({
    id: 'what-is-a-number',
    category: ['Numbers', 'Counting'],
    title: 'What is a number?',
    description: 'Quantity, number and numeral. Counting, ordering and measurement.',
    keywords: ['cardinal', 'ordinal', 'discrete', 'continuous', 'tally', 'representation'],
    content: () => [
      text(
        'A quantity is how many or how much. A number is an abstract mathematical object that can describe quantity, order or position. A numeral is a written representation of a number. The numerals 3 and III name the same number.',
      ),
      grid(1, 3),
      text(
        'Counting pairs each object with one counting word. The last word tells how many objects there are. The same numbers can describe order: first comes before second.',
      ),
      table(
        'Read the same three positions',
        ['Object', 'First', 'Second', 'Third'],
        [['Counting word', 'one', 'two', 'three']],
      ),
      text(
        'A count changes in whole units. A length can lie anywhere between two marks. A measurement records a number together with its unit, to the precision of the instrument.',
      ),
    ],
    demonstration: () => [
      quantity(3),
      text(
        'Remove or add an object. Compare the two numerals for the count with the continuous length below.',
      ),
    ],
    experiment: { example: 'number-line', objectives: [origin, three] },
  }),
  foundation({
    id: 'zero-and-succession',
    category: ['Numbers', 'Natural numbers'],
    title: 'Zero and succession',
    description: 'Zero, successor S(n) = n + 1, and natural number construction.',
    keywords: ['increment', 'empty quantity', 'origin', 'Peano'],
    content: () => [
      text(
        'Zero counts an empty collection. On the number line it also marks the origin, the reference point for signed positions.',
      ),
      line(0, 1),
      text('Here n stands for the current count. Adding one gives the next count.'),
      { kind: 'formula', expression: parse('n+1'), label: 'Successor S(n) =', contextual: true },
      text(
        'Start at zero and apply the successor repeatedly. Each application adds one and produces a different natural number. There is no last natural number. A finite diagram can only display a portion of this sequence.',
      ),
    ],
    demonstration: () => [
      quantity(0),
      text('Every added object takes the collection to the next count.'),
    ],
    experiment: {
      title: 'Build the first integers',
      example: 'number-line',
      objectives: [origin, increment, three, returnToZero, negative],
    },
  }),
  foundation({
    id: 'number-line',
    category: ['Numbers', 'Ordering'],
    title: 'The number line',
    description: 'Positions, direction, distance, order and intervals.',
    keywords: ['absolute value', '|x|', 'opposite', 'additive inverse', 'marker', 'comparison'],
    content: () => [
      text(
        'Zero is the origin. Positive positions lie to its right and negative positions to its left. Each +1 moves one unit right, and each −1 moves one unit left. A point farther right represents a greater number.',
      ),
      { kind: 'formula', expression: parse('abs(-3)=3'), label: 'Distance from zero', contextual: true },
      formula('(-3)+3=0', 'Opposites are additive inverses'),
      line(-3, 3),
      text(
        'Integer marks are discrete. In a continuous view, every point represents a real number, including points between adjacent marks.',
      ),
    ],
    demonstration: () => [
      text(
        'Use the Number line tile to move the position and comparison markers. As each crosses the other, the order changes. Opposite positions sit equally far from the origin.',
      ),
    ],
    experiment: {
      example: 'number-line',
      objectives: [
        origin,
        {
          prompt: 'Drag the position marker.',
          action: 'drag',
          observation:
            'Dragging directly changes the coordinate. In Discrete mode the marker lands on integers.',
        },
        {
          prompt: 'Move to −2 by any available route.',
          position: -2,
          control: 'decrement',
          observation: 'The opposite of −2 is 2 and both positions have distance 2 from zero.',
        },
      ],
    },
  }),
  foundation({
    id: 'integers',
    category: ['Numbers', 'Integers'],
    title: 'Integers and negative numbers',
    description: 'Predecessors, signs, magnitude and movement across zero.',
    keywords: ['P(n)=n-1', 'subtraction', 'signed quantity', 'additive inverse'],
    content: () => [
      { kind: 'formula', expression: parse('n-1'), label: 'Predecessor P(n) =', contextual: true },
      text(
        'There is no natural number immediately before zero. Extending the line to the left gives −1, −2, and so on. The integers include zero and the natural numbers together with their negatives.',
      ),
      line(-1, 0),
      text(
        'A negative number can represent a position or a signed quantity, such as metres below a reference level. It cannot be the number of objects in a collection. The magnitude gives the size, and the sign indicates direction relative to zero.',
      ),
      text('The predecessor reverses a successor: P(S(n)) = n.'),
      text(
        'Adding a positive integer moves right. Subtracting it moves left. Subtracting a negative integer reverses the leftward move and therefore moves right.',
      ),
    ],
    demonstration: () => [
      text(
        'On the Number line tile, use −1 at zero, then +1. Equal moves in opposite directions bring the marker back to zero.',
      ),
    ],
    experiment: {
      example: 'number-line',
      objectives: [
        origin,
        negative,
        {
          ...increment,
          position: 0,
          prompt: 'Use +1 to undo the predecessor step.',
          observation: 'Successor and predecessor undo one another on the integers.',
        },
      ],
    },
  }),
  foundation({
    id: 'number-systems',
    category: ['Numbers', 'Number systems'],
    title: 'Number types overview',
    related: ['number-line', 'zero-and-succession', 'integer-operations', 'triangle-classification'],
    topics: ['Numbers', 'Number line', 'Integers'],
    description: 'Natural, integer, rational, real and complex numbers.',
    keywords: ['irrational', 'real', 'complex', 'sqrt(2)', 'x^2=-1', 'ℕ ℤ ℚ ℝ ℂ'],
    content: () => [
      text('Number systems extend what we can represent and which equations we can solve.'),
      { kind: 'number-systems' },
      text(
        'Read a box inside another box as “every member here is also a member there”. Start at 3 in the natural numbers and trace outward: 3 is still the same number when called an integer, a rational number or a real number. The arrow of reasoning does not reverse: −3 is an integer but cannot count a collection.',
      ),
      {
        kind: 'table',
        label: 'Number systems',
        headings: ['Number system', 'Examples'],
        rows: [
          ['Natural numbers (ℕ)', '0, 1, 2, 3, …'],
          ['Integers (ℤ)', '…, −2, −1, 0, 1, 2, …'],
          ['Rational numbers (ℚ)', '½, −¾, 0.25'],
          ['Irrational numbers', '√2, π, e'],
          ['Real numbers (ℝ)', 'Every point on the number line'],
          ['Complex numbers (ℂ)', '2 + 3i, −i, 5'],
        ],
      },
      {
        kind: 'observation',
        text: 'Rational and irrational numbers partition the real numbers. Here ℕ includes zero. Some authors begin ℕ at one.',
      },
      text(
        'A rational number is a quotient a/b of integers with b ≠ 0. Irrational numbers are real numbers that cannot be written as such a quotient.',
      ),
      text(
        'A complex number has the form a + bi, where a and b are real and i² = −1. Setting b to zero recovers the real numbers.',
      ),
    ],
    demonstration: () => [
      formula('0-1=-1', 'Subtracting from zero requires integers'),
      formula('1/2', 'Dividing one by two requires rational numbers'),
      formula('d^2=1^2+1^2', 'The unit square has diagonal √2, which is irrational'),
      text(
        'If √2 = a/b in lowest terms, a² = 2b² forces a even. Substituting a = 2k forces b even as well, contradicting lowest terms.',
      ),
      formula('x^2=-1', 'No real square is negative. In ℂ, the solutions are i and −i.'),
    ],
    experiment: {
      example: 'number-line',
      objectives: [
        origin,
        negative,
        {
          prompt: 'Choose Continuous and drag the marker to about halfway between zero and one.',
          position: 0.5,
          tolerance: 0.1,
          control: 'drag',
          observation:
            'The exact midpoint is ½. Your marker is close to it and lies between two consecutive integers.',
        },
      ],
    },
  }),
  foundation({
    id: 'integer-operations',
    category: ['Arithmetic', 'Integers'],
    title: 'Integer operations',
    description: 'Addition, subtraction, multiplication and division.',
    keywords: ['sum', 'difference', 'product', 'quotient', 'division by zero'],
    content: () => [
      text(
        'Addition combines signed changes. Subtraction adds the opposite. Multiplying equal signs gives a positive product, and multiplying unlike signs gives a negative product.',
      ),
      formula('2+(-3)=-1', 'Start at 2 and move three units left'),
      line(-1, 2),
      formula('2-(-3)=5', 'Subtracting a negative reverses the direction'),
      line(5, 2),
      text(
        'Division reverses multiplication when the divisor is nonzero. Integer division can produce a noninteger rational number. Division by zero is undefined.',
      ),
    ],
    demonstration: () => [
      text(
        'Start at zero and use −1 twice. Then use +1 twice. The operations cancel because the signed changes sum to zero.',
      ),
    ],
    experiment: {
      example: 'number-line',
      objectives: [
        origin,
        { prompt: 'Move to 2.', position: 2, observation: 'You are two units right of the origin.' },
        {
          prompt: 'Find 2 + (−3) on the number line.',
          position: -1,
          control: 'decrement',
          observation: 'Adding −3 from 2 moves three units left and crosses zero.',
        },
      ],
    },
  }),
];
