import { pairingScene } from '../../../engine/education/classification-scenes';
import { formula } from '../../references/content';
import { wall, type Reading } from '../checkpoint';
import { bar, grid, hundredGrid, line, picture, strip, table } from '../illustrations';

function partner(n: number): Reading {
  return {
    prompt: 'Add one counter. What will happen to the loose counter?',
    illustration: picture(`${n} counters arranged two at a time`, pairingScene(n)),
    answer: 'It will have a partner.',
    reason:
      'The next counter completes the unfinished pair. The number of pairs changes, but none of the old pairs needs to break.',
    distractors: [
      [
        'It will still be alone.',
        'Trace the finished pairs first. Where could you put one more counter?',
      ],
    ],
  };
}
export const pairingWall = wall('partner', 'Pairing and succession', 'parity', partner(5), partner(9));
function order(n: number): Reading {
  return {
    prompt: 'Which marked position is greater?',
    illustration: line(-n, -n - 2),
    answer: String(-n),
    reason: 'Greater means farther right, not farther from zero.',
    distractors: [
      [
        String(-n - 2),
        'Distance ignores direction. Read the marks from left to right to compare positions.',
      ],
    ],
  };
}
export const orderWall = wall(
  'signed-order',
  'Position or distance?',
  'number-line',
  order(1),
  order(3),
);
function cut(parts: number[]): Reading {
  const half = parts.reduce((a, b) => a + b, 0) / 2;
  return {
    prompt: `One strip has ${parts.length} labelled pieces. Which piece covers half the whole length?`,
    illustration: strip(
      parts,
      parts.map((_, i) => String.fromCharCode(65 + i)),
      'Strip with successive widths in the proportions ' + parts.join(' to '),
    ),
    answer: String.fromCharCode(65 + parts.indexOf(half)),
    reason:
      'Two copies of that length fill the whole strip exactly. Counting labels alone does not measure a fraction.',
    distractors: [
      ...parts.flatMap((size, i): [string, string][] =>
        size === half
          ? []
          : [
              [
                String.fromCharCode(65 + i),
                'Imagine placing two copies of this piece end to end. Would they reach the far end of the strip?',
              ],
            ],
      ),
      [
        'None: every piece has the same share.',
        'Compare widths, not names. A denominator counts parts of one fixed size.',
      ],
    ],
  };
}
export const partitionWall = wall(
  'equal-cuts',
  'What counts as a half?',
  'fractions-decimals',
  cut([1, 1, 2]),
  cut([3, 1, 1, 1]),
);
function refine(n: number, d: number): Reading {
  return {
    prompt: 'Split each piece in two without moving either end. Which reading still fits the shading?',
    illustration: bar(n, d),
    answer: `${2 * n}/${2 * d}`,
    reason: 'Both counts double. Each new unit is half as long, so the shaded length stays fixed.',
    distractors: [
      [
        `${n}/${2 * d}`,
        'The cuts pass through shaded pieces too. Trace the two new pieces inside each old one.',
      ],
      [
        `${2 * n}/${d}`,
        'The shaded count changes, but so does the number of equal pieces in the whole.',
      ],
    ],
  };
}
export const refineWall = wall(
  'same-length',
  'Same whole, different units',
  'equivalent-fractions',
  refine(2, 3),
  refine(3, 5),
);
function base(p: number): Reading {
  return {
    prompt: `A price falls by ${100 - p}%. The shaded part represents the sale price. What does the entire grid represent?`,
    illustration: hundredGrid(p),
    answer: 'The starting price',
    reason: 'The original price sets the unit of comparison. Only the retained part is paid.',
    distractors: [
      [
        'The sale price',
        'The sale price is the shaded part alone. Look for the quantity before any cells were removed.',
      ],
      ['The amount saved', 'Only the unshaded cells represent the discount.'],
    ],
  };
}
export const baseWall = wall(
  'percent-base',
  'Identify the base',
  'percent-operators',
  base(75),
  base(60),
);
function rows(r: number, c: number): Reading {
  return {
    prompt: `The tiles are shared equally among ${r} people, one row each. What does the quotient count?`,
    illustration: grid(r, c),
    answer: 'Tiles in one row',
    reason: 'The dividend counts all tiles. Dividing by the number of equal rows measures one share.',
    distractors: [
      ['The number of rows', 'That number was given. Follow one row from left to right.'],
      ['All the tiles', 'That is the amount before sharing.'],
    ],
  };
}
export const groupsWall = wall(
  'unit-groups',
  'Read division in an array',
  'multiplication-division',
  rows(3, 5),
  rows(4, 2),
);
function ratio(a: number, b: number): Reading {
  return {
    prompt: 'Which fraction measures A relative to the entire strip?',
    illustration: strip(
      [a, b],
      [`A · ${a}`, `B · ${b}`],
      `A is ${a} units wide and B is ${b} units wide`,
    ),
    answer: `${a}/${a + b}`,
    reason: 'Use the length of A as the numerator and the combined length as the denominator.',
    distractors: [
      [
        `${a}/${b}`,
        'That compares A with B alone. Trace the denominator from the first end of the strip to the last.',
      ],
      [`${b}/${a + b}`, 'That uses the other part as the numerator. Start with the named part.'],
    ],
  };
}
export const ratioWall = wall(
  'which-whole',
  'Part to part or part to whole?',
  'ratios',
  ratio(3, 4),
  ratio(2, 5),
);
function rate(m: number, km: number): Reading {
  return {
    prompt: 'Which change preserves the distance travelled per hour?',
    illustration: table('A steady journey', ['Time (min)', 'Distance (km)'], [[String(m), String(km)]]),
    answer: 'Scale time and distance together.',
    reason:
      'Kilometres per hour compares paired quantities. Repeating a steady trip repeats both its duration and its distance.',
    distractors: [
      [
        'Change minutes to 60 but keep the same distance.',
        'That would spread the same distance over a longer time, changing the rate.',
      ],
    ],
  };
}
export const rateWall = wall('rate-unit', 'Same journey rate', 'rates', rate(15, 2), rate(20, 3));
function rational(n: number, d: number): Reading {
  return {
    prompt: 'Which observation establishes that the marked share is rational?',
    illustration: bar(n, d),
    answer: 'It is an integer count of equal parts of one whole.',
    reason: 'Its numerator and nonzero denominator are integers. A decimal display is not needed.',
    distractors: [
      [
        'It is less than one.',
        'Irrational numbers can lie between zero and one too. Look at how the length was constructed.',
      ],
    ],
  };
}
export const rationalWall = wall(
  'rational-share',
  'Recognise a quotient',
  'rational-numbers',
  rational(2, 7),
  rational(4, 9),
);
function exponent(n: number): Reading {
  return {
    prompt: 'What does the raised numeral count?',
    illustration: formula(`3^${n}`),
    answer: 'Copies of 3 in a product',
    reason:
      'A positive whole-number exponent counts factors. It is not an instruction to multiply the base by the exponent.',
    distractors: [
      [
        'Copies of 3 in a sum',
        'Repeated addition describes an ordinary whole-number multiple. Here the copies are multiplied.',
      ],
    ],
  };
}
export const powerWall = wall('factor-count', 'Read a power', 'exponents', exponent(2), exponent(4));

function fractionUnit(n: number, d: number): Reading {
  return {
    prompt: `In ${n}/${d}, what does the bottom number count?`,
    illustration: bar(n, d),
    answer: `All ${d} equal parts of the whole`,
    reason:
      'The denominator names the unit by counting how many such units fill the whole. The numerator counts how many of that unit are taken.',
    distractors: [
      [
        `Only the ${n} shaded parts`,
        'That count tells you the numerator. Include the unshaded length when finding the unit.',
      ],
      [
        `Only the ${d - n} unshaded parts`,
        'The denominator describes the whole strip, not just what remains.',
      ],
    ],
  };
}
export const fractionUnitWall = wall(
  'bar-unit',
  'Identify the unit',
  'fractions-decimals',
  fractionUnit(2, 5),
  fractionUnit(3, 7),
);
