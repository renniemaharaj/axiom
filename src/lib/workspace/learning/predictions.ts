import { powers } from './number-exploration';
import { prediction } from './prediction';
import { classifyInteger } from '../../engine/education/number-classification';
import type { ReferenceBlock, ReferenceContext } from '../references/model';
import { formula, text } from '../references/content';
import { bar, grid, hundredGrid, legDiagram, line, machine, splitGrid, table } from './illustrations';
import { evaluatedFormula } from './lessons/blocks';
import type { ConceptId } from './concepts';

export const predictions: Partial<Record<ConceptId, (context: ReferenceContext) => ReferenceBlock[]>> = {
  'notation-in-context': prediction(
    'Input',
    2,
    1,
    6,
    'Two instructions end in parentheses. Let x be the number three and let f be the rule “add three”. Predict what x(n) and f(n) will do to the same input n.',
    (n) => [
      grid(n, 3),
      evaluatedFormula(`3*${n}`, 'Product: one row of three for each copy'),
      machine(n, 'Add three', n + 3),
      text(
        'In the product, three is a factor. In the function, three is added once. Read what the name stands for before interpreting the parentheses.',
      ),
    ],
  ),
  'coordinates-graphs': prediction(
    'Starting height',
    1,
    -3,
    3,
    'Hold the input at two. Change the height where the line crosses the vertical axis. Which coordinate of the point moves?',
    (k) => [
      table(
        'Read two points on the line',
        ['Input', 'Double the input', 'Add the starting height'],
        [
          ['0', '0', String(k)],
          ['2', '4', String(4 + k)],
        ],
      ),
      text(
        `The point at input two is now (2, ${4 + k}). A change in starting height moves every output by the same amount without changing the input.`,
      ),
    ],
  ),
  'perfect-powers': prediction(
    'Edge length',
    2,
    1,
    4,
    'A square is the floor of a cube. Before adding layers, predict how often the floor count fits into the cube count. Does doubling an edge just double the number of cubes?',
    (n) => [
      ...powers(n),
      text(
        `Each layer has ${n * n} cells. Stack ${n} layers: the copies run in a third direction. Doubling each edge doubles the count in each of three directions, not just one.`,
      ),
    ],
  ),
  'symbolic-transformations': prediction(
    'Test input',
    2,
    0,
    5,
    'Two proposed branches start from three times the sum of x and one. In one branch the extra one is repeated in every row; in the other it appears only once. Which branch preserves the starting expression?',
    (n) => [
      grid(3, n + 1),
      evaluatedFormula(`3*(${n}+1)`, 'Three complete rows'),
      evaluatedFormula(`3*${n}+3`, 'Three copies of each part'),
      evaluatedFormula(`3*${n}+1`, 'Only one extra tile'),
    ],
  ),
  parity: prediction(
    'Starting count',
    4,
    0,
    9,
    'A different question: add a complete pair instead of a single object. Will this change whether the count is odd? Choose a starting count and predict.',
    (n) => [
      line(n, n + 2),
      text(
        `The counts ${n} and ${n + 2} are both ${n % 2 ? 'odd' : 'even'}. The two new objects can partner each other, so no old pairing has to change.`,
      ),
    ],
  ),
  'equality-inequality': prediction(
    'Change on both sides',
    1,
    -4,
    4,
    'Move both markers by the same signed amount. Can translating the pair reverse their order?',
    (k) => [
      line(-2 + k, 1 + k),
      formula(`(-2)+(${k})<1+(${k})`, 'The distance between the markers stays three units'),
    ],
  ),
  'addition-subtraction': prediction(
    'Change to undo',
    3,
    -4,
    4,
    'Travel from one by a signed amount, then subtract that same amount. Before revealing the markers, predict the return position.',
    (n) => [
      line(1 + n, 1),
      formula(`(1+(${n}))-(${n})=1`, 'Undo the move, including a move to the left'),
    ],
  ),
  'multiplication-division': prediction(
    'Tiles per row',
    4,
    1,
    8,
    'Keep three rows and add one tile to every row. Predict how much the product increases; does it depend on the original row length?',
    (n) => [splitGrid(3, n, 1), formula(`3*(${n}+1)-3*${n}=3`, 'One extra column')],
  ),
  primes: prediction(
    'Candidate',
    1,
    1,
    16,
    'Before looking for a factor, decide whether a single-row arrangement proves primality. Try 1, then a square such as 9.',
    (n) => {
      const c = classifyInteger(n);
      return [
        grid(...(c.pairs.at(-1) ?? [1, n])),
        text(
          n === 1
            ? 'One makes a strip but has only one distinct divisor.'
            : c.prime
              ? 'Only a single row is possible, apart from turning the strip. There are exactly two distinct positive divisors.'
              : 'The rectangle has sides greater than one. A strip is possible too, but it is not the only arrangement.',
        ),
      ];
    },
  ),
  'fractions-decimals': prediction(
    'Equal pieces in the whole',
    4,
    2,
    10,
    'Keep the numerator at two. If you add cuts to the whole while choosing only two pieces, will the shaded length grow?',
    (n) => [
      bar(2, n),
      text(
        'More equal pieces in the same whole means each piece is shorter. Two of the smaller pieces cover less length.',
      ),
    ],
  ),
  'equivalent-fractions': prediction(
    'Added to both counts',
    1,
    0,
    5,
    'Try adding the same number to both parts of the writing 1/2 rather than multiplying both by a scale. Predict whether the two bars still match.',
    (k) => [
      bar(1, 2),
      bar(1 + k, 2 + k),
      text(
        k
          ? 'Adding changes the share: the unshaded count stays one while its unit gets smaller.'
          : 'Adding zero leaves both counts unchanged.',
      ),
    ],
  ),
  'fraction-sums': prediction(
    'Common cuts per sixth',
    1,
    1,
    4,
    'Can a unit smaller than a sixth also measure a half plus a third? Predict whether using more cuts changes the sum.',
    (k) => [
      bar(5 * k, 6 * k),
      formula(`(${3 * k}+${2 * k})/${6 * k}=5/6`, 'Both pours measured in the new unit'),
    ],
  ),
  'fraction-products': prediction(
    'Quarters selected',
    3,
    0,
    4,
    'Take half of a selected share rather than half of the whole. Predict where the new endpoint lies, even when no quarters were selected.',
    (n) => [
      bar(n, 4),
      bar(n, 8),
      formula(`(1/2)*(${n}/4)=${n}/8`, 'One of two equal shares of the original shading'),
    ],
  ),
  'percent-change': prediction(
    'Percentage lost',
    20,
    0,
    100,
    'Instead of reversing a rise, remove a percentage from 80. Predict when it becomes impossible to reconstruct the starting amount from the final one.',
    (p) => [
      hundredGrid(100 - p),
      evaluatedFormula(`80*(1-${p}/100)`, 'Retained amount'),
      text(
        p === 100
          ? 'Nothing remains from any starting price. Division by the zero multiplier is undefined.'
          : 'The nonzero retained share lets you recover the original by division.',
      ),
    ],
  ),
  ratios: prediction(
    'Extra measures of each colour',
    1,
    0,
    5,
    'Add equal amounts instead of scaling both parts. Predict whether two red to three blue is preserved.',
    (n) => [
      bar(2, 5),
      bar(2 + n, 5 + 2 * n),
      text(
        'Compare the red share of the entire mixture in each bar. Equal additions preserve the difference between counts, not in general their ratio.',
      ),
    ],
  ),
  'direct-inverse': prediction(
    'Starting fee',
    2,
    0,
    5,
    'Compare fares for two and four kilometres at three per kilometre. Must doubling distance double the fare? Predict at which fee it will.',
    (f) => [
      table(
        'Fare including the starting fee',
        ['Distance (km)', 'Fare'],
        [
          ['2', String(f + 6)],
          ['4', String(f + 12)],
        ],
      ),
      text(
        f
          ? 'Both fares contain the fee once, not twice.'
          : 'With no starting fee the fare is directly proportional to distance.',
      ),
    ],
  ),
  exponents: prediction(
    'Exponent',
    0,
    0,
    4,
    'In one expression the minus belongs to the base. In the other it acts on the finished power. Predict when the two signs differ.',
    (n) => [
      evaluatedFormula(`(-2)^${n}`, 'Signed base'),
      evaluatedFormula(`-(2^${n})`, 'Opposite of a positive power'),
    ],
  ),
  radicals: prediction(
    'Signed side candidate',
    -3,
    -5,
    5,
    'Square the candidate, then take the principal square root. Does it always return the number you started with?',
    (n) =>
      [
        grid(Math.max(1, Math.abs(n)), Math.max(1, Math.abs(n))),
        formula(`sqrt((${n})^2)=${Math.abs(n)}`, 'The length is the magnitude'),
      ].filter((b) => n !== 0 || b.kind !== 'diagram'),
  ),
  'algebra-expressions': prediction(
    'Test value of x',
    0,
    -2,
    4,
    'Compare x + x with x times x. They agree for some inputs. Is that enough for equivalence?',
    (n) => [
      evaluatedFormula(`(${n})+(${n})`, 'Double the input'),
      evaluatedFormula(`(${n})*(${n})`, 'Square the input'),
      text(
        n === 0 || n === 2
          ? 'The readings coincide here. Test a different input before making a general claim.'
          : 'This single mismatch disproves equivalence for all real inputs.',
      ),
    ],
  ),
  'algebra-area': prediction(
    'Movable cut',
    2,
    1,
    5,
    'Slide a vertical cut inside a rectangle six units wide without moving its edges. Which piece grows, and what stays fixed?',
    (n) => [splitGrid(3, n, 6 - n), formula(`3*${n}+3*${6 - n}=18`, 'Two areas, one fixed whole')],
  ),
  'trig-expressions': prediction(
    'Reference vertex (1 or 2)',
    1,
    1,
    2,
    'Keep all three side lengths fixed. Move the reference from one acute angle to the other. Will sine still use the same numerator?',
    (n) => [legDiagram(1, n === 2), formula(n === 1 ? '3/5' : '4/5', 'Sine at the marked vertex')],
  ),
  'centre-spread': prediction(
    'Minutes added to every wait',
    2,
    0,
    5,
    'Instead of changing only the longest wait, delay everyone equally. Predict which changes: the middle time or the distance between the extremes.',
    (n) => [
      table(
        'Sorted waits in minutes',
        ['Sample', 'First', 'Middle', 'Last'],
        [
          ['Before', '1', '3', '7'],
          ['After', String(1 + n), String(3 + n), String(7 + n)],
        ],
      ),
      formula(`${7 + n}-${1 + n}=6`, 'Range is invariant under a common shift'),
    ],
  ),
  probability: prediction(
    'Event threshold',
    4,
    1,
    6,
    'On a fair die count results that are even OR above the chosen threshold. Predict when simply adding the two counts will double-count a face.',
    (n) => {
      const faces = [1, 2, 3, 4, 5, 6];
      const tally = (xs: number[]) => xs.join(', ') || 'None';
      return [
        table(
          'Count distinct outcomes',
          ['Event', 'Faces'],
          [
            ['Even', '2, 4, 6'],
            ['Above threshold', tally(faces.filter((x) => x > n))],
            ['Both', tally(faces.filter((x) => x > n && x % 2 === 0))],
            ['Either', tally(faces.filter((x) => x > n || x % 2 === 0))],
          ],
        ),
        bar(faces.filter((x) => x > n || x % 2 === 0).length, 6),
      ];
    },
  ),
};
