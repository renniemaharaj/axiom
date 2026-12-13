import { bar, grid, legDiagram, line, picture, splitGrid, strip, table } from './illustrations';
import { pairingScene, triangularScene } from '../../engine/education/classification-scenes';
import { groupsWall, powerWall, orderWall } from './preparation/quantity-checks';
import {
  balanceWall,
  groupWall,
  sideWall,
  scopeWall,
  contextWall,
} from './preparation/structure-checks';
import type { ReferenceBlock } from '../references/model';
import { links, list, text } from '../references/content';
import { notation, formulaExample, workpad, type LessonContent } from './lessons/blocks';
import { languageLessons } from './lessons/language';
import { representationsLessons } from './lessons/representations';
import { proportionsLessons } from './lessons/proportions';
import { statisticsLessons } from './lessons/statistics';
import { percentageExample } from './axiom-examples';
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

export const lessonContent: Partial<Record<ConceptId, LessonContent>> = {
  ...languageLessons,
  ...representationsLessons,
  ...proportionsLessons,
  ...statisticsLessons,

  parity: {
    theory: [
      text(
        'A pair contains two objects. Pairing 8 objects leaves none over, while pairing 7 leaves one. An integer is divisible by 2 if it is exactly 2 times another integer.',
      ),
      text(
        'Zero is even because it is 2 times 0. Negative integers follow the same rule, so −4 is even and −3 is odd.',
      ),
      picture('Four pairs with one counter left over', pairingScene(9)),
      text(
        'Each outline encloses a pair. Counting the outlines tells you how many twos fit; the loose dot tells you whether any unit remains.',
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
      formulaExample('5-(-2)', 'Subtract [the opposite of two]'),
      line(-2, 2),
      text(
        'Read the inside sign first: the number two is reflected across zero. The outside sign has something on each side: it tells you to subtract the entire signed quantity from five.',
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
      line(-4, -1),
      text(
        'Trace from the left mark to the right one. Even though four units is a greater distance than one unit, the position −4 is less than −1.',
      ),
      formulaExample('-4<-1', 'Negative four is less than negative one'),
      orderWall,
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
      line(3, -2),
      text(
        'Start at the lower marker, −2. Count five spaces, not five marks, toward the right. Your arrival position is 3. An addend describes a change, not necessarily the endpoint.',
      ),
      formulaExample('-2+5=3'),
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
      grid(3, 4),
      text(
        'Read each row as one group. Cover two rows: four tiles remain in the uncovered row. Read the same array by columns and you see four equal groups of three instead.',
      ),
      formulaExample('3*4=4*3'),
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
      grid(2, 6),
      grid(3, 4),
      text(
        'Both rectangles use twelve tiles with none left over. The different side lengths are witnesses: they show which integers divide twelve exactly.',
      ),
      groupsWall,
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
      grid(1, 5),
      text(
        'Five tiles make this strip or the same strip turned upright. Two equal rows would leave a spare tile. A prime has exactly two distinct positive divisors: one and itself. One is not prime because these would be the same divisor.',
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
      table(
        'Why the final digit can test evenness',
        ['Digits', 'Complete tens', 'Ones left'],
        [
          ['34', '3 groups of 10', '4'],
          ['35', '3 groups of 10', '5'],
        ],
      ),
      text(
        'Ten objects always make five pairs. After pairing every ten, only the ones digit can leave an object without a partner.',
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
      bar(3, 4),
      text(
        'Look at one piece first: four equal lengths fill the whole. Read one as a quarter, then count three of that unit. This reading needs both the number of equal parts and the number selected.',
      ),
      formulaExample('3/4=0.75'),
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
      grid(3, 3),
      formulaExample('3^2=3*3', 'Three squared: two factors of three'),
      text(
        'The raised two does not name two rows. It records that the same length supplies both dimensions of this square.',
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
      grid(4, 4),
      formulaExample('sqrt(16)=4', 'Which nonnegative side length gives sixteen cells?'),
      powerWall,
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
        'Start with grouped expressions. Apply powers and roots before multiplication and division, then addition and subtraction. Read a chain of additions and subtractions, or of explicit multiplications and divisions, from left to right. Stacked powers group from the top down. Group expressions to make the intended scope clear.',
      ),
      splitGrid(4, 2, 3),
      text(
        'Every row here contains the whole group two plus three. Four rows repeat both parts. Without that grouping, the multiplier can apply to just one term.',
      ),
      formulaExample('4*(2+3)', 'Four copies of the whole row'),
      scopeWall,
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
      line(-2, 2),
      text(
        'Count unit steps from zero in each direction. Both ends are integers. Only the end on the nonnegative side can count objects.',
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
      bar(3, 8),
      text(
        'This length is three steps of size one eighth from zero. The ratio describes the point exactly, even when another fraction uses more steps to reach it.',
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
      table(
        'Narrowing the square root of two',
        ['Trial side', 'Area', 'Compared with 2'],
        [
          ['1.41', '1.9881', 'below'],
          ['1.42', '2.0164', 'above'],
        ],
      ),
      text(
        'The bracket gives the length a location but does not make either endpoint its exact value. The contradiction proof in Demonstration explains why no integer ratio gives the exact length.',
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
      table(
        'Same line, different kinds of points',
        ['Point', 'Reason for membership'],
        [
          ['½', 'Ratio of integers'],
          ['√2', 'Real square root, not an integer ratio'],
        ],
      ),
      formulaExample('1/2<sqrt(2)'),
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
      table(
        'Two directions from the origin',
        ['Number', 'Across (real)', 'Up (imaginary coefficient)'],
        [
          ['2 + 3i', '2', '3'],
          ['2 − 3i', '2', '−3'],
          ['2', '2', '0'],
        ],
      ),
      text(
        'A negative vertical coordinate directs you down. All three points have the same horizontal coordinate; only the last lies on the real axis.',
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
      ...powers(2),
      text(
        'Count across and down for the square, then count layers for the cube. Equal edge lengths do not give equal counts in two and three dimensions.',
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
      picture('Rows of one, two, three and four dots', triangularScene(4)),
      text(
        'Cover the bottom row. The smaller triangle has six dots. The next term is not four times six: it adds the four new dots to those already there.',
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
      line(-3, 3),
      text(
        'Measure the gap to zero, not a directed trip. Each marker is three unit intervals from zero, so the same magnitude describes two different positions.',
      ),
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
      table(
        'Keep track of scale',
        ['Stage', 'Working product', 'Still to do'],
        [
          ['Translate 25% of 80', '25 × 80', 'divide by 100'],
          ['Rescale the factors', '100 × 20', 'divide by 100'],
          ['Multiply', '2000', 'divide by 100'],
        ],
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
      line(4, 3),
      text(
        'Imagine a claim that three is the last integer. Its successor is already an integer beyond it. Changing the proposed last number only moves this same contradiction along the line.',
      ),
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
      strip([4, 3], ['x', '3'], 'Strip divided into an unknown length and three known units'),
      strip([7], ['7'], 'Equal strip measuring seven units'),
      text(
        'Read the upper strip as x plus three, and the lower one as seven. The equals sign says their ends line up. Removing three units from both right ends keeps the remaining lengths equal.',
      ),
      balanceWall,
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
      splitGrid(3, 4, 2),
      text(
        'Follow one row across the colour change: four tiles then two tiles. Repeat the entire row three times. A vertical cut separates twelve tiles from six without adding or removing any.',
      ),
      formulaExample('3*(4+2)=3*4+3*2'),
      groupWall,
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
      text(
        'A function assigns exactly one output to each allowed input. Two inputs can share an output; the same input cannot be assigned two different outputs.',
      ),
      ...linearGraph(1),
      text(
        'Read the marker as an ordered pair: one across, then three up. The comma separates two coordinates; it does not ask you to add them.',
      ),
      contextWall,
      notation('variable', 'function-call', 'open-interval'),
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
      grid(2, 5),
      text(
        'Cover a single cell with your finger. That cell is one square unit. Now follow only the outside edges: this is a length, so it is counted in units, not square units.',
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
      legDiagram(1),
      formulaExample('3/5', 'Sine of the marked angle'),
      text(
        'The small square marks the right angle. The leg across from θ has length three; the sloping side across from the square has length five. Sine compares these two lengths, in that order.',
      ),
      sideWall,
      notation('sin', 'cos', 'tan', 'arcsin', 'arccos', 'arctan', 'degrees', 'radians', 'angle'),
    ],
    demonstration: [
      legDiagram(1),
      formulaExample('3/5', 'Sine at the lower acute angle'),
      legDiagram(1, true),
      formulaExample('4/5', 'Sine at the upper acute angle'),
      text(
        'The triangle did not move. Your reference angle changed, so you looked across to a different side. The denominator still measures the same hypotenuse.',
      ),
      text('Other right triangles give other ratios. For example:'),
      formulaExample('sin(30°)=1/2'),
      formulaExample('tan(45°)=1'),
    ],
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
      splitGrid(2, 3, 1),
      formulaExample('2*(3+1)=2*3+2*1'),
      text(
        'Distributing follows the cut down the array. Factoring follows complete rows instead. The two paths describe the same tiles; a branch records the path rather than changing the quantity.',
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
