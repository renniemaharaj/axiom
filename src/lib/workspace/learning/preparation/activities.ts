import { formula, text } from '../../references/content';
import type { ReferenceBlock, ReferenceContext } from '../../references/model';
import { prediction } from '../prediction';
import { bar, grid, hundredGrid, legDiagram, line, machine, strip, table } from '../illustrations';
import {
  areaWall,
  balanceWall,
  cumulativeWall,
  contextWall,
  groupWall,
  pointWall,
  sampleWall,
  scopeWall,
  shiftWall,
  sideWall,
} from './structure-checks';
import {
  baseWall,
  groupsWall,
  fractionUnitWall,
  orderWall,
  pairingWall,
  partitionWall,
  powerWall,
  rateWall,
  rationalWall,
  ratioWall,
  refineWall,
} from './quantity-checks';
import { timeDistribution } from '../lessons/grouped-times';
import { evaluatedFormula } from '../lessons/blocks';
import { wall, type Checkpoint, type Reading } from '../checkpoint';
function nines(n: number): Reading {
  return {
    prompt: 'Why can the first term be ignored when testing divisibility by nine?',
    illustration: formula(`9*${n}+(${n}+2)`),
    answer: 'It contains only complete groups of nine.',
    reason: 'Removing a multiple of nine cannot change the remainder after division by nine.',
    distractors: [
      [
        'It has fewer digits.',
        'Size is not the issue. Look at the factor multiplying the number of tens.',
      ],
    ],
  };
}

export interface Preparation {
  title: string;
  explore: (context: ReferenceContext) => ReferenceBlock[];
  checks: Checkpoint[];
  /** Stable ID of the independent practice question this investigation prepares. */
  practice: string;
}
export const preparations: Record<string, Preparation[]> = {
  numbers: [
    {
      title: 'Steps, positions and partners',
      practice: 'successor',
      explore: prediction(
        'Pairs on the table',
        2,
        0,
        5,
        'Start with complete pairs. Place one more counter beside them. Predict the two neighbouring counts on the line, including when the table starts empty.',
        (k) => [
          ...(k ? [grid(k, 2)] : [text('The table is empty: its count is zero.')]),
          line(2 * k + 1, 2 * k),
          text(
            `The lower marker names the starting count, ${2 * k}. The upper marker shows its successor. The new counter has no partner yet.`,
          ),
        ],
      ),
      checks: [pairingWall, orderWall],
    },
  ],
  language: [
    {
      title: 'Read a recipe as a grouped instruction',
      practice: 'read-scope',
      explore: prediction(
        'Scoops in the first bowl',
        3,
        0,
        8,
        'Pool two bowls and share between two people. Change the first bowl. Predict whether pooling before sharing gives the same result as sharing only the second bowl.',
        (a) => [
          table(
            'Two possible readings',
            ['First bowl', 'Second bowl', 'People'],
            [[String(a), '4', '2']],
          ),
          evaluatedFormula(`(${a}+4)/2`, 'Half of the combined amount'),
          evaluatedFormula(`${a}+4/2`, 'First amount plus half the second'),
          text(
            'Try an empty first bowl. Agreement at this one setting does not make the instructions interchangeable.',
          ),
        ],
      ),
      checks: [scopeWall, contextWall],
    },
  ],
  arithmetic: [
    {
      title: 'From a fraction to rows of hundredths',
      practice: 'fraction',
      explore: prediction(
        'Fifths of a sheet',
        2,
        0,
        5,
        'Imagine each fifth of a sheet divided into two rows of ten squares. Predict the number of full rows, then change the shaded share.',
        (n) => [
          hundredGrid(n * 20),
          formula(`${n}/5=${n * 20}/100`, 'Two ways of measuring one shaded area'),
        ],
      ),
      checks: [fractionUnitWall, refineWall],
    },
    {
      title: 'Repeated groups or repeated factors?',
      practice: 'power',
      explore: prediction(
        'Number of threes',
        2,
        1,
        4,
        'Write one more three. Does the result grow by three, or by a factor of three? Try both readings.',
        (n) => [
          grid(n, 3),
          evaluatedFormula(Array(n).fill('3').join('+'), 'One row for each addend'),
          evaluatedFormula(Array(n).fill('3').join('*'), 'One factor for each copy of the base'),
        ],
      ),
      checks: [groupsWall, powerWall],
    },
    {
      title: 'Trade tens for ones',
      practice: 'rules',
      explore: prediction(
        'Tens',
        3,
        1,
        8,
        'Keep two ones and trade each ten for nine plus one. Before changing the tens count, predict the remainder after removing groups of nine.',
        (n) => [
          formula(`${10 * n + 2}=9*${n}+(${n}+2)`, 'What the digit sum leaves after removing nines'),
          text(
            `The remaining ${n + 2} units might still contain a group of nine. Test the boundary at seven tens.`,
          ),
        ],
      ),
      checks: [wall('nine-trade', 'Why the digit sum works', 'divisibility', nines(4), nines(7))],
    },
  ],
  'number-systems': [
    {
      title: 'Can a square also be a triangular number?',
      practice: 'classify-0',
      explore: prediction(
        'Units per side',
        3,
        1,
        6,
        'Build a square and compare its area with the running triangle totals. Try sides 1 and 6. Does one classification exclude the other?',
        (n) => [
          grid(n, n),
          formula(`${n}^2=${n * n}`),
          table(
            'Totals as rows grow',
            ['Rows', 'Dots'],
            [
              ['1', '1'],
              ['2', '3'],
              ['3', '6'],
              ['4', '10'],
              ['5', '15'],
              ['6', '21'],
              ['7', '28'],
              ['8', '36'],
            ],
          ),
        ],
      ),
      checks: [powerWall],
    },
    {
      title: 'Locate a share between integers',
      practice: 'places',
      explore: prediction(
        'Thirds from zero',
        2,
        0,
        3,
        'Mark the endpoint of a strip divided into thirds. Which settings land on whole-number positions? Which are still rational?',
        (n) => [
          bar(n, 3),
          formula(`${n}/3`),
          text(
            n === 0 || n === 3
              ? 'This endpoint is both rational and an integer.'
              : 'This interior point is rational but not an integer.',
          ),
        ],
      ),
      checks: [rationalWall],
    },
  ],
  'fraction-methods': [
    {
      title: 'Measure two pours with one unit',
      practice: 'sum',
      explore: prediction(
        'Sixths in the second pour',
        1,
        0,
        4,
        'Start with one third of a litre. Add up to four sixths. Predict when the combined pours exactly fill a one-litre jug.',
        (n) => [
          bar(2 + n, 6),
          formula(`1/3+${n}/6=${2 + n}/6`, 'Each shaded cell measures one sixth of a litre'),
        ],
      ),
      checks: [partitionWall, refineWall],
    },
    {
      title: 'Undo a sale by finding one share',
      practice: 'discount-base',
      explore: prediction(
        'Price after a quarter off',
        45,
        3,
        90,
        'The sale tag pays for three equal shares; the starting price covered four. Predict what one share costs before changing the tag.',
        (n) => [
          strip(
            [1, 1, 1, 1],
            ['paid', 'paid', 'paid', 'off'],
            'Three retained quarters and one discounted quarter',
          ),
          evaluatedFormula(`${n}/3`, 'Cost of one share'),
          evaluatedFormula(`4*(${n}/3)`, 'Cost of four shares before the discount'),
        ],
      ),
      checks: [baseWall],
    },
  ],
  proportion: [
    {
      title: 'Allocate a harvest and compare rates',
      practice: 'share',
      explore: prediction(
        'Baskets per hour',
        2,
        1,
        6,
        'Each basket holds three green and four yellow pears. Double the packing rate. Which changes: green pears per hour, or green pears per basket?',
        (n) => [
          strip([3, 4], ['3 green', '4 yellow'], 'Three green and four yellow pears per basket'),
          table(
            'Packed in one hour',
            ['Baskets', 'Green pears', 'Yellow pears'],
            [[String(n), String(3 * n), String(4 * n)]],
          ),
          formula(`${3 * n}/${n}=3`, 'Green pears per basket'),
        ],
      ),
      checks: [ratioWall, rateWall],
    },
  ],
  algebra: [
    {
      title: 'Keep a hidden length fixed',
      practice: 'balance',
      explore: prediction(
        'Units added to both strips',
        2,
        0,
        6,
        'One strip contains a hidden length and a two-unit piece. It matches a seven-unit strip. Add the same extension to both. Must the hidden length change?',
        (n) => [
          formula(`x+2+${n}=7+${n}`, 'Extended strips'),
          strip([5, 2 + n], ['x', `${2 + n}`], 'Upper strip: hidden length and known pieces'),
          strip([7 + n], [String(7 + n)], 'Lower strip: measured total'),
          text(
            'Remove the common extension mentally. The original ends still match; the extension did not change what x stands for.',
          ),
        ],
      ),
      checks: [balanceWall, groupWall],
    },
  ],
  functions: [
    {
      title: 'From a changing height to a graph point',
      practice: 'evaluate',
      explore: prediction(
        'Seconds elapsed',
        2,
        0,
        5,
        'A platform starts three metres high and rises one metre each second. Predict the point for time zero. Does zero input have to give zero output?',
        (t) => [
          machine(t, 'Add three', t + 3),
          table(
            'Platform readings',
            ['Seconds (input)', 'Metres (output)'],
            [[String(t), String(t + 3)]],
          ),
          text(
            `On the graph go ${t} units right from the origin, then ${t + 3} units up. Reversing the coordinates would describe a different reading.`,
          ),
        ],
      ),
      checks: [pointWall],
    },
  ],
  geometry: [
    {
      title: 'Rearrange the same number of tiles',
      practice: 'area',
      explore: prediction(
        'Rectangle arrangement',
        1,
        1,
        3,
        'Twelve tiles can make one, two or three equal rows. Predict whether the border length stays fixed when the area does.',
        (r) => [
          grid(r, 12 / r),
          formula(`${r}*${12 / r}=12`, 'Interior, in square units'),
          evaluatedFormula(`2*(${r}+${12 / r})`, 'Border, in length units'),
        ],
      ),
      checks: [areaWall],
    },
  ],
  statistics: [
    {
      title: 'Sampling at a gate',
      practice: 'sample',
      explore: prediction(
        'Walkers entering another gate',
        4,
        0,
        10,
        'One observer counts four walkers and four cyclists at the main gate. Add walkers only at a second gate. Can the first observer see that change?',
        (n) => [
          table(
            'Walking share by sampling frame',
            ['Frame', 'Walkers', 'All arrivals'],
            [
              ['Main gate', '4', '8'],
              ['Both gates', String(4 + n), String(8 + n)],
            ],
          ),
          formula(`(${4 + n})/${8 + n}`, 'Share among all arrivals'),
        ],
      ),
      checks: [sampleWall],
    },
    {
      title: 'Read one sample in two graphs',
      practice: 'differences',
      explore: (c) => [
        text(
          'Set the last two classes to equal counts. Predict how equal areas in a histogram appear in the running totals. Now empty the middle class and compare again.',
        ),
        ...timeDistribution(c, 'histogram'),
        ...timeDistribution(c, 'cumulative').filter((b) => b.kind === 'diagram' || b.kind === 'table'),
      ],
      checks: [cumulativeWall],
    },
  ],
  trigonometry: [
    {
      title: 'Same slope at two scales',
      practice: 'sides',
      explore: prediction(
        'Scale of a ramp',
        1,
        1,
        5,
        'Lengthen the ramp and both legs by the same factor. Does the steepness change? Compare the vertical rise with the sloping length.',
        (k) => [
          legDiagram(k),
          formula(`${3 * k}/${5 * k}=3/5`, 'Sine of the marked angle: rise over sloping length'),
        ],
      ),
      checks: [sideWall],
    },
  ],
  advanced: [
    {
      title: 'Two paths through a percentage',
      practice: 'shift',
      explore: prediction(
        'Base in hundreds',
        2,
        1,
        6,
        'Take 15% of several whole hundreds. Predict the result by finding 15 in each hundred; compare with multiplying first and shifting last.',
        (n) => [
          formula(`15*${n}`, 'Fifteen from each hundred'),
          formula(`(15*${100 * n})/100=${15 * n}`, 'Apply the scale after multiplication'),
        ],
      ),
      checks: [shiftWall],
    },
  ],
};
