import { formula } from '../../references/content';
import { wall, type Reading } from '../checkpoint';
import { grid, legDiagram, strip, table } from '../illustrations';

function scope(n: number): Reading {
  return {
    prompt: 'Which instruction matches the fraction bar?',
    illustration: formula(`(a+b)/${n}`),
    answer: `Add first; divide the sum by ${n}.`,
    reason: 'The bar extends under both terms. The whole numerator is one operand of division.',
    distractors: [
      [
        `Divide only b by ${n}.`,
        'Follow the full width of the fraction bar. Where does the numerator begin?',
      ],
      [
        `Divide ${n} by the sum.`,
        'The quantity above the bar is being shared; the lower quantity names the divisor.',
      ],
    ],
  };
}
export const scopeWall = wall('scope', 'Read the grouping', 'reading-expressions', scope(4), scope(7));
function balance(n: number): Reading {
  return {
    prompt: `Both strips have the same length. Which change leaves them equal?`,
    illustration: table(
      'Two descriptions of a length',
      ['Upper strip', 'Lower strip'],
      [[`x plus ${n} units`, `${2 * n} units`]],
    ),
    answer: `Remove ${n} units from each.`,
    reason: 'Equal lengths have equal remainders after the same length is cut from each.',
    distractors: [
      [
        `Remove ${n} units from the upper strip only.`,
        'Picture the two right ends before and after the cut. Would they still line up?',
      ],
      [
        'Remove x from one and the whole lower strip from the other.',
        'Equal changes are needed, not simply one cut on each side.',
      ],
    ],
  };
}
export const balanceWall = wall(
  'equal-changes',
  'Preserve equality',
  'equality-inequality',
  balance(3),
  balance(5),
);
function inputs(x: number): Reading {
  return {
    prompt: 'Which ordered pair belongs to the graph of this rule?',
    illustration: table(
      'One setting of the machine',
      ['Input', 'Double', 'Then add one'],
      [[String(x), String(x * 2), String(x * 2 + 1)]],
    ),
    answer: `(${x}, ${2 * x + 1})`,
    reason:
      'The horizontal coordinate is the input. The vertical coordinate records the final output, not the intermediate result.',
    distractors: [
      [
        `(${2 * x + 1}, ${x})`,
        'Trace the rule from its input column. That column supplies the first coordinate.',
      ],
      [`(${x}, ${x * 2})`, 'Doubling is only the first stage. Follow the row all the way across.'],
    ],
  };
}
export const pointWall = wall(
  'in-out',
  'From a rule to a point',
  'coordinates-graphs',
  inputs(2),
  inputs(-3),
);
function units(r: number, c: number): Reading {
  return {
    prompt: 'Which measurement counts the squares without gaps or overlaps?',
    illustration: grid(r, c),
    answer: 'Area, in square units',
    reason: 'Each cell covers part of the interior. One side of a cell, by contrast, measures a length.',
    distractors: [
      [
        'Perimeter, in units',
        'Trace only the outside edges for perimeter. Interior cells measure a different property.',
      ],
    ],
  };
}
export const areaWall = wall(
  'cover-trace',
  'Cover or trace?',
  'shapes-measurements',
  units(2, 6),
  units(4, 3),
);
function opposite(k: number, top: boolean): Reading {
  return {
    prompt: 'Which length lies opposite the marked angle θ?',
    illustration: legDiagram(k, top),
    answer: String((top ? 4 : 3) * k),
    reason:
      'The opposite side does not touch the marked vertex. Moving the reference angle swaps the roles of the legs.',
    distractors: [
      [
        String((top ? 3 : 4) * k),
        'That leg touches the marked vertex. Follow the side on the far side of the triangle instead.',
      ],
      [String(5 * k), 'The sloping side is opposite the square corner, not the marked acute angle.'],
    ],
  };
}
export const sideWall = wall(
  'reference-angle',
  'Find a side by its relationship',
  'right-triangle',
  opposite(1, false),
  opposite(2, true),
);
function nesting(n: number): Reading {
  return {
    prompt: 'Which group is already included in the last column?',
    illustration: table('Running counts', ['Under 5 min', 'Under 10 min'], [[String(n), String(n + 6)]]),
    answer: 'Every time below 5 minutes',
    reason: 'A time below five is also below ten. A class count is the increase, not the next total.',
    distractors: [
      [
        'Only times from 5 to under 10 minutes',
        '“Under 10” has no lower cut at 5. Try placing a time of 3 minutes in each column.',
      ],
    ],
  };
}
export const cumulativeWall = wall(
  'nested-counts',
  'Read a running total',
  'cumulative-frequency',
  nesting(3),
  nesting(7),
);
function sample(place: string, excluded: string): Reading {
  return {
    prompt: 'Can this sample alone represent all journeys to school without selection bias?',
    illustration: table(
      'Sampling plan',
      ['Target', 'Where journeys are selected'],
      [['All students', place]],
    ),
    answer: 'No: the selection depends on travel mode.',
    reason: `${excluded} could be missed entirely. A larger sample from the same place does not fix the selection rule.`,
    distractors: [
      [
        'Yes, if enough journeys are counted.',
        'More observations reduce some random variation, but who has no chance of being sampled?',
      ],
    ],
  };
}
export const sampleWall = wall(
  'sample-frame',
  'Who can enter a sample?',
  'data-frequency',
  sample('At the bicycle rack', 'Walkers'),
  sample('On the school bus', 'Cyclists'),
);
function shift(n: number): Reading {
  return {
    prompt: 'Which instruction still applies to the working product?',
    illustration: formula(`${n}*100<<2`, 'Axiom notation: pending left shift'),
    answer: 'Divide the product by 100.',
    reason:
      'Two leftward places scale by one hundredth. Changing the factors does not discharge a pending shift.',
    distractors: [
      [
        'Subtract two from the product.',
        'A place change scales a value; it is not a change by two units.',
      ],
      [
        'Drop the shift once one factor is 100.',
        'The new factors still represent the working product, not the shifted result.',
      ],
    ],
  };
}
export const shiftWall = wall('pending', 'Read a pending scale', 'axiom-notation', shift(12), shift(8));
function distribute(n: number, fixed: number): Reading {
  return {
    prompt: `This is one row. Which product counts ${n} complete rows like it?`,
    illustration: strip(
      [3, fixed],
      ['x tiles', `${fixed} ${fixed === 1 ? 'tile' : 'tiles'}`],
      `A row containing a variable group of tiles followed by ${fixed} fixed tiles`,
    ),
    answer: `${n}(x + ${fixed})`,
    reason: 'The outside factor repeats the entire row, including all the fixed tiles each time.',
    distractors: [
      [
        `${n}x + ${fixed}`,
        'That repeats the variable group but includes the fixed group only once. Inspect the end of every row.',
      ],
    ],
  };
}
export const groupWall = wall(
  'whole-row',
  'What does the factor repeat?',
  'reading-expressions',
  distribute(3, 2),
  distribute(4, 1),
);

function contextReading(symbol: string, scalar: boolean): Reading {
  const product = 'Use the named number as a factor.';
  const apply = 'Send the input through the named rule.';
  return {
    prompt: 'What do the parentheses ask you to do here?',
    illustration: table(
      'Read the name first',
      ['Name stands for', 'Writing'],
      [[scalar ? 'A number' : 'A function', `${symbol}(4)`]],
    ),
    answer: scalar ? product : apply,
    reason: scalar
      ? 'Juxtaposition with a scalar means multiplication, even without a visible times sign.'
      : 'A function name introduces a rule. Four is its input; the rule determines its output.',
    distractors: [
      [
        scalar ? apply : product,
        scalar
          ? 'Has a rule been named, or a number? Look at the first column.'
          : 'Look at the type of the name. Is there a numerical factor in front of the parentheses?',
      ],
    ],
  };
}
export const contextWall = wall(
  'name-type',
  'Read the name before the parentheses',
  'notation-in-context',
  contextReading('g', true),
  contextReading('g', false),
);
