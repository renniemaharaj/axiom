import { links, list, text } from '../references/content';
import type { ReferenceBlock, ReferenceContext } from '../references/model';
import { percentageExample } from './axiom-examples';
import { parse } from '../../engine/mathematics/expression';
import type { ConceptId } from './concepts';
import {
  vary,
  pairs,
  factors,
  signed,
  powers,
  triangle,
  divisibility,
  rectangle,
  linearGraph,
} from './number-exploration';
import { advancedProofNote } from './proofs';

const notation = (...ids: string[]): ReferenceBlock => ({ kind: 'notation', ids });
const workpad = (source: string): ReferenceBlock => ({ kind: 'workpad', expression: parse(source) });
const formulaExample = (source: string, label?: string): ReferenceBlock => ({
  kind: 'formula',
  expression: parse(source),
  ...(label && { label }),
  contextual: true,
});

interface LessonContent {
  theory: ReferenceBlock[];
  demonstration: ReferenceBlock[];
  experiment: ReferenceBlock[] | ((context: ReferenceContext) => ReferenceBlock[]);
}

export const lessonContent: Partial<Record<ConceptId, LessonContent>> = {
  parity: {
    theory: [
      text(
        'A pair contains two objects. Pairing 8 objects leaves none over, while pairing 7 leaves one. An integer is divisible by 2 if it is exactly 2 times another integer.',
      ),
      text(
        'Zero is even because it is 2 times 0. Negative integers follow the same rule, so −4 is even and −3 is odd.',
      ),
      notation('integer', 'negate'),
    ],
    demonstration: [text('Pair up seven counters, then add one more.'), ...pairs(7), ...pairs(8)],
    experiment: vary(
      'Integer',
      7,
      -48,
      48,
      'Change the integer by one. Will there be a counter without a partner? For negative integers, pair the counters in its magnitude.',
      pairs,
    ),
  },
  notation: {
    theory: [
      text(
        'Read each symbol in context. Between two expressions, − indicates subtraction. Before one expression, it asks for the opposite. × between factors means multiply, while the letter x can be a variable. A variable is a letter standing for a value.',
      ),
      notation(
        'add',
        'subtract',
        'negate',
        'multiply',
        'divide',
        'equal',
        'less',
        'greater',
        'at-most',
        'at-least',
        'not-equal',
        'group',
        'fraction',
        'power',
        'root',
        'abs',
        'percent',
        'variable',
        'pi',
        'e',
        'imaginary-unit',
        'natural',
        'integer',
        'rational',
        'real',
        'complex',
        'member',
      ),
      links('algebra-expressions', 'axiom-notation'),
    ],
    demonstration: [
      text(
        'Select the first minus sign, then the one inside the parentheses. Read the explanation for each mark.',
      ),
      workpad('7-(-3)'),
    ],
    experiment: [
      text(
        'Rewrite the expression as an addition without parentheses. Select the expression, enter your rewrite in the inspector, and compare the values.',
      ),
      workpad('7-(-3)'),
    ],
  },
  'equality-inequality': {
    theory: [
      text(
        'A comparison is a statement that can be true or false. The open side of < or > faces the larger value. An extra bar allows equality.',
      ),
      notation('equal', 'not-equal', 'less', 'greater', 'at-most', 'at-least'),
    ],
    demonstration: [
      text(
        'Execute the addition on the left. The two sides are written differently at first, but their values match.',
      ),
      workpad('3+2=5'),
      formulaExample('-4<-1', 'Order on the number line'),
    ],
    experiment: [
      text(
        'Select x and substitute −4. Return to the first step and try 0 instead. When is the comparison true?',
      ),
      workpad('x<-1'),
    ],
  },
  'addition-subtraction': {
    theory: [
      text(
        'On the number line, adding a positive amount moves right. Subtracting it moves left. Subtracting a negative has the same effect as adding its opposite.',
      ),
      notation('add', 'subtract', 'negate'),
      links('number-line', 'integer-operations'),
    ],
    demonstration: [
      text('Start at −2 and add 5. Execute the addition to find the end position.'),
      workpad('-2+5'),
      formulaExample('2-(-3)=5', 'Subtracting a negative moves right'),
    ],
    experiment: [
      text(
        'Substitute −3 for x, then try 3 from the first step. Which subtraction moves you to the right?',
      ),
      workpad('2-x'),
    ],
  },
  'multiplication-division': {
    theory: [
      text(
        'Three groups of four make twelve. Division reverses the question and asks how many groups fit, or how large each group is. Division by zero is undefined.',
      ),
      notation('multiply', 'divide', 'fraction'),
      links('multiplication-chart', 'integer-operations'),
    ],
    demonstration: [
      ...factors(12),
      text('Use division to find the number of tiles in each of the three rows.'),
      workpad('12/3'),
    ],
    experiment: [
      text('Select n and substitute the number of groups. Compare 3 groups with 4 groups.'),
      workpad('12/n'),
    ],
  },
  factors: {
    theory: [
      text(
        'If 12 = 3 × 4, both 3 and 4 are factors of 12, and 12 is a multiple of both. Each nonzero integer divides zero. Zero itself is excluded as a divisor. Positive factor pairs of |n| can be used to form signed pairs for negative n.',
      ),
      notation('multiply', 'abs'),
    ],
    demonstration: [...factors(12)],
    experiment: vary(
      'Number of tiles',
      12,
      1,
      36,
      'Arrange the tiles in equal rows. Compare 12 tiles with 13: which total allows more rectangles?',
      factors,
    ),
  },
  primes: {
    theory: [
      text(
        'Primes and composites are positive integers greater than 1. Two is the only even prime. Every larger even integer has 2 as an additional factor.',
      ),
    ],
    demonstration: [
      text('Compare rectangles made with 16 tiles and 17 tiles. Only the prime requires a single row.'),
      ...factors(16),
      ...factors(17),
    ],
    experiment: [{ kind: 'sieve' }],
  },
  divisibility: {
    theory: [
      list('Some tests in base ten', [
        '2: the last digit is even.',
        '3 or 9: the digit sum is divisible by 3 or 9 respectively.',
        '4: the last two digits form a multiple of 4.',
        '5 or 10: the last digit is 0 or 5 for 5, and 0 for 10.',
        '6: both the tests for 2 and 3 pass.',
      ]),
      text(
        'Use the digits of the magnitude for negative integers. Zero is divisible by every nonzero integer.',
      ),
    ],
    demonstration: [
      text(
        'For 126, the digit sum is 9, so 3 and 9 divide 126. Its last digit is even, so 2 also divides it. Together these show that 6 divides 126.',
      ),
      workpad('126/6'),
    ],
    experiment: vary(
      'Integer',
      126,
      -999,
      999,
      'Change the last digit of 126. Can the new value be divisible by 3 but not by 9?',
      divisibility,
    ),
  },
  'fractions-decimals': {
    theory: [
      text(
        'The denominator determines the size of a part. The numerator counts those parts. A decimal uses tenths, hundredths and smaller place values. A percentage expresses a value per hundred.',
      ),
      notation('fraction', 'percent'),
      links('axiom-notation'),
    ],
    demonstration: [
      formulaExample('3/4=0.75'),
      formulaExample('25%=25/100'),
      text('Translate the percentage to a pending shift, then apply it to the product.'),
      workpad('25%*240'),
    ],
    experiment: [
      text(
        'Substitute 4 for the denominator d. Revisit the first step and try 8. What happens to the share?',
      ),
      workpad('3/d'),
    ],
  },
  exponents: {
    theory: [
      text(
        'In 2³, 2 is the base and 3 is the exponent. A nonzero base raised to zero is 1. A negative integer exponent gives the reciprocal of the corresponding positive power.',
      ),
      notation('power', 'group'),
    ],
    demonstration: [
      text('Execute the two multiplications. Their product is the third power of 2.'),
      workpad('2*2*2'),
      formulaExample('2^(-3)=1/8'),
      formulaExample('(-2)^2=4'),
      formulaExample('-2^2=-4'),
    ],
    experiment: [
      text('Substitute 3 for n and predict the sign. From the first step, try 4 instead.'),
      workpad('(-2)^n'),
    ],
  },
  radicals: {
    theory: [
      text(
        'A radical is notation for a root. The square root symbol selects the nonnegative root. A cube root asks for a value whose cube is the given number and can be negative.',
      ),
      notation('root', 'power'),
      links('complex-numbers'),
    ],
    demonstration: [
      text('Execute the square root, then compare with the reverse operation below.'),
      workpad('sqrt(25)'),
      formulaExample('5^2=25'),
      formulaExample('(-2)^3=-8', 'The cube root of −8 is −2.'),
    ],
    experiment: [
      text('Substitute 81 for x. Which radicand would make the square root one unit larger?'),
      workpad('sqrt(x)'),
    ],
  },
  precedence: {
    theory: [
      text(
        'Start with grouped expressions. Apply powers and roots before multiplication and division, then addition and subtraction. For a run of explicit operations at the same level, work left to right. Group expressions to make the intended scope clear.',
      ),
      notation('group', 'power', 'multiply', 'fraction'),
    ],
    demonstration: [
      text(
        'Execute the multiplication first, then the addition. Compare the result with the grouped expression below.',
      ),
      workpad('2+3*4'),
      formulaExample('(2+3)*4=20'),
      formulaExample('12/3*2=8'),
    ],
    experiment: [
      text('Select the exponentiation and execute it. Which operation can you execute next?'),
      workpad('2+3*4^2'),
    ],
  },
  'natural-integer': {
    theory: [
      text(
        'Some texts begin the natural numbers at 1. The convention in Axiom includes 0. Adding the negatives of the positive naturals gives the integers.',
      ),
      notation('natural', 'integer', 'member'),
      links('number-systems'),
    ],
    demonstration: [
      text(
        '0 and 4 are both natural numbers and integers. −4 is an integer outside the natural numbers.',
      ),
      formulaExample('-4+4=0'),
    ],
    experiment: vary(
      'Integer',
      -4,
      -10,
      10,
      'Move the marker toward zero. At which integer does it first enter the natural numbers?',
      signed,
    ),
  },
  'rational-numbers': {
    theory: [
      text(
        'Integers are rational because each can be written with denominator 1. A decimal is rational when it terminates or repeats from some point onward.',
      ),
      notation('rational', 'fraction'),
      links('number-systems'),
    ],
    demonstration: [
      formulaExample('3/8=0.375'),
      formulaExample('-4=-4/1'),
      text('The decimal expansion of 1/3 is 0.333… with the digit 3 repeating indefinitely.'),
    ],
    experiment: [
      text(
        'Substitute 8 for d, then try 9 from the first step. Which fraction simplifies to one third?',
      ),
      workpad('3/d'),
    ],
  },
  'irrational-numbers': {
    theory: [
      text(
        'An irrational decimal neither terminates nor eventually repeats. The square root symbol asks for the nonnegative number whose square equals the value inside it. The real numbers here mean all points on the number line.',
      ),
      notation('root', 'pi', 'e', 'real'),
      links('number-systems'),
    ],
    demonstration: [
      formulaExample('sqrt(2)', 'The side of a square with area 2'),
      text(
        'Its value lies between 1.41 and 1.42 because their squares lie below and above 2 respectively. No ratio of integers represents the exact length.',
      ),
      {
        kind: 'proof',
        note: advancedProofNote,
        steps: [
          'Suppose √2 = a/b for positive integers a and b with no common factor greater than 1.',
          'Squaring gives a² = 2b², so a² is even. The square of an odd integer is odd, so a is even.',
          'Write a = 2k. Substituting and dividing by 2 gives b² = 2k², so b is also even.',
          'Both a and b then have common factor 2, contradicting the choice of the fraction. Therefore √2 is irrational.',
        ],
      },
    ],
    experiment: [
      text(
        'Substitute 1.41 for x and compare its square with 2. Repeat from the first step using 1.42.',
      ),
      workpad('x^2<2'),
    ],
  },
  'real-numbers': {
    theory: [
      text(
        'Every point on the number line corresponds to a real number. The rational and irrational sets are disjoint, and together they form the reals.',
      ),
      notation('real', 'rational'),
      links('number-systems'),
    ],
    demonstration: [
      formulaExample('1<sqrt(2)'),
      formulaExample('sqrt(2)<2'),
      text('A rational and an irrational value can both be placed on the same number line.'),
    ],
    experiment: [
      text(
        'Substitute 3 for the numerator n. Repeat with 2. Which fraction lies above the square root of 2?',
      ),
      workpad('sqrt(2)<n/2'),
    ],
  },
  'complex-numbers': {
    theory: [
      text(
        'In a + bi, a is the real part and b is the coefficient of the imaginary part. The plane represents the pair (a, b). When b = 0, the value is real.',
      ),
      notation('imaginary-unit', 'complex'),
      links('number-systems'),
    ],
    demonstration: [
      text(
        'On the complex plane, 2 + 3i is two units right and three up. Multiplying i by i gives −1. Consequently (2i)² is −4.',
      ),
    ],
    experiment: [
      text('Place the point at 2 + 3i. Change just the imaginary part: which way does the point move?'),
      { kind: 'complex-plane' },
    ],
  },
  'perfect-powers': {
    theory: [
      text(
        'A nonnegative square can make an equal-sided grid. A positive cube counts unit cubes in a stack. Zero is both a square and a cube. Negative integers can be cubes because three negative factors give a negative result.',
      ),
      notation('power', 'root'),
    ],
    demonstration: [text('Build a cube by stacking three copies of the same square.'), ...powers(3)],
    experiment: vary(
      'Units per side',
      2,
      1,
      5,
      'Lengthen each side by one unit. Compare the number of cells in a layer with the number in the stack.',
      powers,
    ),
  },
  'number-patterns': {
    theory: [
      text(
        'The triangular sequence starts with 0, 1, 3, 6, 10 and grows by one longer row at each step. A proper positive divisor is a positive divisor smaller than the whole number.',
      ),
    ],
    demonstration: [
      text('A triangle grows by adding a row that is one dot longer than the last.'),
      ...triangle(4),
      text('A different pattern makes a number perfect: its proper divisors add back to the number.'),
      formulaExample('1+2+4+7+14=28'),
    ],
    experiment: vary(
      'Rows',
      3,
      1,
      10,
      'Add a row. Predict how many new dots the triangle will need.',
      triangle,
    ),
  },
  'absolute-value': {
    theory: [
      notation('abs'),
      text('Opposite numbers are equally far from zero. The absolute value of zero is zero.'),
    ],
    demonstration: [
      text('Measure each distance from zero. The points are on opposite sides but equally far away.'),
      workpad('abs(-7)=abs(7)'),
    ],
    experiment: [
      text('Substitute −7 for x, then try 7 from the first step. Does the distance from zero change?'),
      workpad('abs(x)'),
    ],
  },
  'axiom-notation': {
    theory: [
      text(
        'These three symbols are Axiom-specific shorthand. Write decimal shifts conventionally as division or multiplication by a power of ten. Write normalization as multiplying one factor by a nonzero scale and dividing another by the same scale.',
      ),
      notation('shift-left', 'shift-right', 'normalize'),
    ],
    demonstration: [
      text('Start with 25% of 240. Keep the division by 100 until the end.'),
      ...percentageExample().map((expression, index): ReferenceBlock => ({
        kind: 'formula',
        expression,
        contextual: true,
        label:
          [
            'Original percentage',
            'Defer division by 100',
            'Normalize using scale 4 and retain the shift',
            'Multiply the working factors',
            'Apply the pending shift',
          ][index] ?? 'Evaluated expression',
      })),
    ],
    experiment: [
      text('Try a product with a factor of 25. Can you turn it into 100 without changing the product?'),
      workpad('25*240'),
    ],
  },
  'proof-by-contradiction': {
    theory: [
      text('If assuming the opposite leads to two incompatible results, that assumption is false.'),
    ],
    demonstration: [
      text(
        'Suppose there is a greatest integer n. Then n + 1 is an integer larger than n, contradicting the assumption.',
      ),
    ],
    experiment: [
      text('Select n and substitute any integer. Can that integer be greater than its successor?'),
      workpad('n+1>n'),
    ],
  },
  'algebra-expressions': {
    theory: [
      text(
        'To solve an equation, find the values that make it true. Applying the same reversible operation to both sides preserves its solutions.',
      ),
      notation('variable', 'equal', 'or'),
    ],
    demonstration: [text('Subtract 3 from both sides, then simplify to isolate x.'), workpad('x+3=7')],
    experiment: [
      text('Isolate x by balancing the equation. Which operation undoes the addition?'),
      workpad('x+3=7'),
    ],
  },
  'algebra-area': {
    theory: [
      text('The areas of the pieces add up to the whole rectangle’s area.'),
      notation('multiply', 'group'),
    ],
    demonstration: [
      text('Distribute the factor 3 to split the rectangle into two parts.'),
      workpad('3(x+2)'),
      formulaExample('3(4+2)=12+6', 'Two rectangles of height 3'),
    ],
    experiment: [
      text('Select x and substitute a width. Does splitting the rectangle change its area?'),
      workpad('3*(x+2)=3*x+6'),
    ],
  },
  'coordinates-graphs': {
    theory: [
      text(
        'The first coordinate gives the horizontal position and the second gives the vertical position. A function graph contains the point (x, y) when y is the output at x.',
      ),
      notation('variable'),
    ],
    demonstration: [
      text(
        'Find 2 on the horizontal axis and follow it up to the line. The height of the point is the output.',
      ),
      ...linearGraph(2),
    ],
    experiment: vary(
      'Input x',
      0,
      -4,
      4,
      'Move the input one unit to the right. How far does the point rise?',
      linearGraph,
    ),
  },
  'shapes-measurements': {
    theory: [
      text(
        'A rectangle’s area is width × height. Its perimeter is twice the sum of width and height. Area uses square units.',
      ),
      notation('multiply', 'power'),
    ],
    demonstration: [
      text(
        'Count the squares inside the rectangle for its area. Count the unit edges around its boundary for its perimeter.',
      ),
      ...rectangle(4),
    ],
    experiment: vary(
      'Width',
      4,
      1,
      12,
      'Keep the height at 3 and add a column. How much do the area and perimeter each grow?',
      rectangle,
    ),
  },
  'trig-expressions': {
    theory: [
      text(
        'Opposite and adjacent depend on the angle you choose. The hypotenuse always lies opposite the right angle.',
      ),
      notation('sin', 'cos', 'tan', 'arcsin', 'arccos', 'arctan', 'degrees', 'radians', 'angle'),
    ],
    demonstration: [formulaExample('sin(30°)=1/2'), formulaExample('tan(45°)=1')],
    experiment: [
      text('Substitute 30° for the angle x, then try 60°. Which sine is larger?'),
      workpad('sin(x)'),
    ],
  },
  'symbolic-transformations': {
    theory: [
      text(
        'Branches let you explore several paths from the same expression. Expanding a product and collecting terms are different steps that can lead to equivalent forms.',
      ),
    ],
    demonstration: [
      text('Distribute 2 across the sum. Use the step counter to revisit the original product.'),
      workpad('2(x+3)'),
      links('axiom-notation'),
    ],
    experiment: [
      text(
        'Select 25 and normalize the pair. Try different scales from the first step. What stays the same?',
      ),
      workpad('25*240'),
    ],
  },
};
