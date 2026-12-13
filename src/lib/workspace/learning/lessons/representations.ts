import { fractionUnitWall, partitionWall, refineWall, baseWall } from '../preparation/quantity-checks';
import { bar, hundredGrid, strip, table, unitRows } from '../illustrations';
import { formula, text } from '../../references/content';
import { type ReferenceBlock, type ReferenceContext } from '../../references/model';
import { vary } from '../number-exploration';
import { notation, workpad, type LessonContent } from './blocks';

function representationTable({ options }: ReferenceContext): ReferenceBlock[] {
  const numerators = [1, 2, 3, 4];
  const denominators = [4, 5, 8, 10];
  const pick = (keys: number[], value: number | boolean | undefined, fallback: number) =>
    typeof value === 'number' && keys.includes(value) ? value : fallback;
  const row = pick(numerators, options.row, 3),
    column = pick(denominators, options.column, 4);
  const entries = (keys: number[]) => keys.map((key) => ({ key, label: String(key) }));
  return [
    text(
      'Rows count pieces; columns name their size. Predict which cell will shade half the bar. Select it and compare the decimal and percentage.',
    ),
    {
      kind: 'interactive-table',
      model: {
        label: 'Fractions by numerator and denominator',
        corner: 'n / d',
        rows: entries(numerators),
        columns: entries(denominators),
        selection: { row, column },
        cell: (n, d) => ({ text: `${n}/${d}`, label: `Select ${n} over ${d}` }),
      },
    },
    bar(row, column),
    formula(`${row}/${column}=${row / column}`, 'Same point on the number line'),
    formula(`${row / column}=${(100 * row) / column}%`, 'Same share per hundred'),
  ];
}

export const representationsLessons = {
  'equivalent-fractions': {
    theory: [
      fractionUnitWall,
      text(
        'Fix the whole first. For a positive denominator the bottom number tells how many equal parts make one whole; the top number counts those parts. The denominator cannot be zero. Three quarters of a small sheet need not cover as much area as three quarters of a larger sheet.',
      ),
      bar(3, 4),
      text(
        'Read the bar as “three quarters”. One whole is the length between its ends. The four equal spaces, not the three dividing lines, determine the unit.',
      ),
      text(
        'With nonnegative numerator and positive denominator, a proper fraction has numerator smaller than denominator. In an improper fraction the numerator is at least the denominator. Grouping complete wholes gives a mixed number: seven quarters is one whole and three quarters. The space in mixed-number notation means addition, not multiplication.',
      ),
      unitRows(7, 4),
      text(
        'Each row measures one whole. Read the seven shaded quarters across the row break: four fill the first whole and three continue into the next. The last quarter is empty, but it is still part of that second whole.',
      ),
      notation('fraction'),
      text(
        'Split each piece into two equal pieces. Twice as many are shaded, but each has half the size. More generally, multiplying top and bottom by the same nonzero integer preserves the quotient. Simplify by undoing this step; dividing by the greatest common factor leaves no shared factor greater than one.',
      ),
    ],
    demonstration: [
      bar(3, 4),
      bar(6, 8),
      formula('6/8=3/4', 'Divide both counts by two'),
      formula('7/4=1 3/4', 'Regroup four quarters as one whole'),
    ],
    experiment: vary(
      'Pieces per quarter',
      2,
      1,
      8,
      'Predict which changes when you cut each quarter into more pieces: the shaded length, the count, or both?',
      (k) => [bar(3 * k, 4 * k), formula(`${3 * k}/${4 * k}=3/4`, 'Same whole, finer partition')],
    ),
  },

  'fraction-sums': {
    theory: [
      partitionWall,
      text(
        'Place two one-litre measures side by side in your mind. The lines on the first mark thirds; the lines on the second mark quarters. Their ends match but their first marks do not.',
      ),
      bar(1, 3),
      bar(1, 4),
      text(
        'A third and a quarter are different units. To add or subtract them, subdivide the same whole until each part has the same size. Any common multiple of the denominators works; the least one often keeps the counts small.',
      ),
    ],
    demonstration: [
      text(
        'Pour one third of a litre and one quarter of a litre together. Thirds split into four twelfths each, quarters into three. Count the twelfths; their size does not change.',
      ),
      bar(4, 12),
      bar(3, 12),
      formula('1/3+1/4=(4+3)/12'),
      bar(7, 12),
      formula('1/3-1/4=(4-3)/12', 'Difference between the two amounts'),
    ],
    experiment: vary(
      'Twelfths removed',
      1,
      0,
      8,
      'Start with two thirds of a litre. Predict when the jug will be empty. Does removing one twelfth change the denominator of the measuring unit?',
      (n) => [bar(8 - n, 12), formula(`2/3-${n}/12=${8 - n}/12`, 'Litre remaining')],
    ),
  },
  'fraction-products': {
    theory: [
      text(
        'Half of three quarters means split the three shaded quarters into two equal shares. Cutting every quarter in half makes eighths; one share contains three eighths. In general a/b of c/d takes ac pieces of size 1/(bd).',
      ),
      bar(3, 4),
      text(
        'Keep the same whole; mark eighths instead of quarters. Half of the previous shading ends halfway along that shaded length, not halfway along the whole bar.',
      ),
      bar(3, 8),
      refineWall,
      text(
        'Division asks the reverse question. How many portions of two thirds of a litre fit in one litre? Each third is half a portion, so three thirds make one and a half portions. Scaling both dividend and divisor by the reciprocal of the nonzero divisor turns the divisor into one without changing the quotient.',
      ),
    ],
    demonstration: [
      bar(3, 8),
      formula('(1/2)*(3/4)=3/8', 'Half the shaded amount of a three-quarter bar'),
      formula('(3/4)/(1/8)=6', 'Six eighth-litre cups fit in three quarters of a litre'),
      workpad('(3/4)/(2/3)'),
    ],
    experiment: vary(
      'Cups per litre',
      4,
      1,
      12,
      'Each cup holds one equal part of a litre. Predict whether smaller cups increase or decrease the number needed for three quarters of a litre. A partial cup counts.',
      (d) => [
        formula(`(3/4)/(1/${d})=${3 * d}/4`, 'Number of cups'),
        formula(`(${3 * d}/4)*(1/${d})=3/4`, 'Check by multiplying cups by litres per cup'),
      ],
    ),
  },
  'decimal-place': {
    theory: [
      text(
        'A step right in decimal place value divides the unit by ten. In 0.35 the 3 counts tenths and the 5 counts hundredths. Writing 0.350 trades five hundredths for fifty thousandths without changing the value.',
      ),
      hundredGrid(35),
      text(
        'A full row is a tenth of the square. Trace three complete rows, then five single cells. Read 0.35 as thirty-five hundredths, not as two unrelated digits.',
      ),
      table(
        'One quantity, several units',
        ['Ones', 'Tenths', 'Hundredths', 'Thousandths'],
        [['0', '3', '5', '0']],
      ),
      text(
        'When adding or subtracting, align equal units, not the last digits. When multiplying, multiply the units as well as their counts: tenths times tenths are hundredths. For division, scale both quantities equally until the divisor is a whole number.',
      ),
      text(
        'In long division by a positive integer d there are only d possible remainders. Zero ends the decimal; a repeated nonzero remainder repeats all subsequent digits. In lowest terms a fraction terminates precisely when the denominator divides a power of ten, so its only possible prime factors are 2 and 5.',
      ),
    ],
    demonstration: [
      formula('0.3+0.05=35/100', 'Thirty hundredths plus five hundredths'),
      formula('0.3*0.2=6/100', 'Three tenths times two tenths'),
      formula('0.36/0.4=3.6/4', 'The same quotient'),
      text(
        'For one sixth, 10 divided by 6 gives digit 1, remainder 4. Then 40 gives digit 6 and remainder 4 again. The decimal is 0.1666…; rounding to 0.17 loses exactness.',
      ),
    ],
    experiment: representationTable,
  },
  'percent-operators': {
    theory: [
      text(
        'Percent means per hundred, so 35% is thirty-five hundredths. Acting on a quantity, it takes 35 equal shares out of 100. The operator stays the same when the base changes, but its output usually changes.',
      ),
      hundredGrid(35),
      formula('35%=35/100', 'Thirty-five per hundred'),
      notation('percent', 'fraction'),
      text(
        'To name a fraction as a percent, ask how many parts it would represent out of a hundred. There need not be a whole number of parts: one eighth is twelve and a half hundredths.',
      ),
    ],
    demonstration: [
      formula('1/8=0.125'),
      formula('0.125=12.5%'),
      workpad('12.5%*80'),
      text(
        'One eighth of 80 is 10. The percentage is not the quantity 10; it tells which share of the base to take.',
      ),
    ],
    experiment: vary(
      'Base quantity',
      80,
      1,
      200,
      'Predict what happens to the share if the base doubles while the percentage stays fixed.',
      (n) => [formula(`12.5%*${n}=${n}/8`, 'One eighth of the base')],
    ),
  },
  'percent-change': {
    theory: [
      text(
        'Keep the original whole when adding a change: a 20% rise keeps 100% and adds 20%, so multiply by 1.2. A 20% fall keeps 80%, so multiply by 0.8.',
      ),
      strip([4, 1], ['kept: 80%', 'off'], 'Four fifths retained and one fifth removed'),
      text(
        'The two pieces together represent the original amount. Only the first piece is paid. Reversing the discount must recover both pieces, not take another fifth from the shorter piece.',
      ),
      baseWall,
      text(
        'To recover a starting amount, divide the final amount by the nonzero multiplier. If the amount falls by 100%, the final zero cannot tell you where it started.',
      ),
      {
        kind: 'proof',
        note: 'Why equal percentage rises and falls do not cancel on a positive starting amount.',
        steps: [
          'Call the original amount B and write the percentage as a fraction r of one, with 0 < r ≤ 1.',
          'The rise adds rB. The fall then removes r times the new amount B + rB, that is, rB + r²B.',
          'The amount removed exceeds the amount added by r²B. The final amount is smaller than B.',
        ],
      },
    ],
    demonstration: [
      formula('60/0.8=75', 'Recover the price before a 20% discount'),
      text(
        'Subtracting 20% of 60 would use the sale price as the base, not the original price. Check the reversal by applying the discount again.',
      ),
      workpad('75*0.8'),
    ],
    experiment: vary(
      'Change in percent',
      20,
      0,
      100,
      'Start with 100, increase it, then decrease it by the same percentage. Predict whether you get back to 100. Which base is larger?',
      (p) => [
        formula(`100*(1+${p}/100)=${100 + p}`, 'Base after the increase'),
        formula(`${100 + p}*(1-${p}/100)=${((100 + p) * (100 - p)) / 100}`, 'After the decrease'),
        text(
          'The second change uses the new base. The two multipliers, not the two percentages added together, determine the final value.',
        ),
      ],
    ),
  },
} satisfies Record<string, LessonContent>;
