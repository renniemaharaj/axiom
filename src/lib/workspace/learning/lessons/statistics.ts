import { sampleWall } from '../preparation/structure-checks';
import { strip, table } from '../illustrations';
import { formula, text } from '../../references/content';
import { vary } from '../number-exploration';
import { timeDistribution, distributionPicture } from './grouped-times';
import { evaluatedFormula, workpad, type LessonContent } from './blocks';

export const statisticsLessons = {
  'data-frequency': {
    theory: [
      text(
        'Decide what one observation represents before collecting data. For each journey you might record the travel mode (categorical), number of stops (discrete count) and travel time (continuous measurement). Numerical codes on categories do not turn them into measurements.',
      ),
      table(
        'One row per recorded journey',
        ['Mode', 'Stops', 'Time (min)'],
        [
          ['Bus', '4', '12.5'],
          ['Walk', '0', '8.2'],
          ['Bus', '2', '6.8'],
        ],
      ),
      text(
        'Read across to follow one journey. Read down the first column to count modes. Two occurrences of Bus are two observations, not two different categories.',
      ),
      text(
        'Ask whom the sample represents. Questioning only people leaving a cycle shop is unlikely to represent all commuters. Count each selected journey once and use consistent categories. Relative frequency divides the category count by the total observed; it allows comparison across samples of different sizes.',
      ),
    ],
    demonstration: [
      {
        kind: 'table',
        label: 'Ten journeys to school',
        headings: ['Mode', 'Frequency', 'Relative frequency'],
        rows: [
          ['Walk', '6', '6/10'],
          ['Cycle', '3', '3/10'],
          ['Bus', '1', '1/10'],
        ],
      },
      text(
        'The counts sum to ten and the shares to one. Even a perfectly counted sample can be biased by how the journeys were chosen.',
      ),
    ],
    experiment: vary(
      'Extra cycle journeys',
      2,
      0,
      10,
      'Add only cycle journeys to the sample. Predict what happens to walking frequency and walking relative frequency.',
      (n) => [
        {
          kind: 'table',
          label: 'Revised sample',
          headings: ['Mode', 'Count', 'Share'],
          rows: [
            ['Walk', '6', `6/${10 + n}`],
            ['Cycle', String(3 + n), `${3 + n}/${10 + n}`],
            ['Bus', '1', `1/${10 + n}`],
          ],
        },
        text(
          `There are now ${10 + n} journeys. The walking count has not changed; its denominator includes all the new journeys.`,
        ),
      ],
    ),
  },
  'centre-spread': {
    theory: [
      text(
        'The mean shares the total equally; the median is the middle observation in sorted order (average the middle two for an even count). Modes are the most frequent values; there can be ties. Only the mode makes sense for unordered categories.',
      ),
      table(
        'Find the middle after sorting',
        ['Position', '1', '2', '3', '4', '5'],
        [['Wait (min)', '1', '2', '2', '4', '11']],
      ),
      text(
        'Cross off a value at each end until only the third position remains. The large wait stretches the range, but the middle position is still occupied by 2.',
      ),
      text(
        'Range is maximum minus minimum. Quartiles locate the middle half: here Q1 and Q3 are the medians of the lower and upper halves, excluding the middle observation for an odd sample. The interquartile range (IQR) is Q3 minus Q1. State the convention; small-sample quartiles can differ between methods.',
      ),
    ],
    demonstration: [
      text(
        'For the sorted waits 1, 2, 2, 3, 4, 5, 11 minutes, the median is 3 and the mode is 2. The halves are [1, 2, 2] and [4, 5, 11], so Q1 is 2 and Q3 is 5.',
      ),
      formula('(1+2+2+3+4+5+11)/7=4', 'Mean wait in minutes'),
      formula('5-2=3', 'IQR in minutes'),
    ],
    experiment: vary(
      'Longest wait (min)',
      11,
      6,
      30,
      'Keep six waits fixed and move only the longest one. Predict which summaries notice the change in its size and which depend only on order.',
      (n) => [
        text(`Ordered waits: 1, 2, 2, 3, 4, 5, ${n} minutes.`),
        {
          kind: 'table',
          label: 'Summary in minutes',
          headings: ['Mean', 'Median', 'Mode', 'Range', 'IQR'],
          rows: [[`${17 + n}/7`, '3', '2', String(n - 1), '3']],
        },
      ],
    ),
  },

  'grouped-data': {
    theory: [
      sampleWall,
      text(
        'Measurements can be grouped into adjacent, non-overlapping intervals. A time of exactly 20 minutes belongs in “20 to under 40”, not “10 to under 20”. Grouping preserves counts but loses exact locations within a class.',
      ),
      table(
        'Journeys sorted by duration',
        ['Minutes', '0 to <10', '10 to <20', '20 to <40'],
        [['Count', '4', '6', '6']],
      ),
      text(
        'Draw touching rectangles over a numeric axis. To make each area equal its frequency, set height to frequency divided by class width. With unequal class widths, using raw counts as heights distorts the comparison.',
      ),
      distributionPicture('histogram'),
      text(
        'Look at the second and third rectangles. Doubling width while halving height preserves area. Their equal areas say equal counts, not equal durations.',
      ),
    ],

    demonstration: [
      text(
        'Six journeys in a ten-minute class and six in a twenty-minute class need equal areas. The wider rectangle must be half as high.',
      ),
      formula('6/10=0.6', 'Journeys per minute from 10 to 20'),
      formula('6/20=0.3', 'Journeys per minute from 20 to 40'),
    ],
    experiment: (context) => [
      text(
        'Give the last two classes equal counts. Now predict how many journeys the wider class needs for equal heights.',
      ),
      ...timeDistribution(context, 'histogram'),
    ],
  },
  'cumulative-frequency': {
    theory: [
      text(
        'Order the classes by time. Start with zero below the lowest boundary and add each frequency to the running total. At an upper boundary the height counts every journey strictly below it, not just those in the last class. With nonnegative frequencies the curve cannot fall.',
      ),
      distributionPicture('cumulative'),
      text(
        'Trace the graph from the left boundary. The rise between two consecutive dots counts the journeys added in that class. The dotted guides read a count back to a time.',
      ),
      text(
        'A percentile locates a given share of the distribution. For grouped data, find that share of the total on the vertical axis, move across to the curve, then down to read an estimated time. The 25th, 50th and 75th percentiles give the quartiles and median.',
      ),
    ],
    demonstration: [
      text(
        'Suppose the three classes contain 4, 6 and 6 journeys. The boundary totals are 0, 4, 10 and 16. The median level is eight: between 10 and 20 minutes, four of the six journeys into the class. Straight-line interpolation estimates the median, not an exact observed time.',
      ),
      distributionPicture('cumulative'),
      formula('10+(8-4)/(10-4)*10', 'Estimated median in minutes'),
      formula('16-10=6', 'Recover the count from 20 to under 40'),
    ],
    experiment: (context) => [
      text(
        'Add one journey to the middle class. Before doing so, identify the first boundary whose total will change. Empty that class: what does a horizontal segment mean?',
      ),
      ...timeDistribution(context, 'cumulative'),
    ],
  },
  probability: {
    theory: [
      text(
        'A probability lies between zero and one. For a finite set of equally likely outcomes, divide the favourable count by the total. Relative frequency is an observation, not a guarantee of the probability of the next trial.',
      ),
      strip(
        [1, 1, 1, 1, 1, 1],
        ['1', '2', '3', '4', '5', '6'],
        'Six equal chances for the faces of a fair die',
      ),
      text(
        'Each space represents one possible face, not one past roll. Equal widths encode the assumption of equal chances. A loaded die need not have those chances.',
      ),
      text(
        'For “A or B”, add their probabilities and subtract the overlap counted twice. Mutually exclusive events have no overlap. For “A and then B”, multiply the chance of A by the chance of B given A. Only for independent events can you use the unchanged probability of B.',
      ),
    ],
    demonstration: [
      text(
        'On a fair six-sided die, “even or greater than four” includes 2, 4, 5 and 6. Six satisfies both descriptions, so count it only once.',
      ),
      table(
        'Read each face once',
        ['Event', 'Faces'],
        [
          ['Even', '2, 4, 6'],
          ['Above four', '5, 6'],
          ['Either event', '2, 4, 5, 6'],
        ],
      ),
      formula('3/6+2/6-1/6=4/6'),
      text(
        'A bag has two red counters and one blue. Draw uniformly. Without replacement, a first red leaves one red among two counters; replacing and mixing restores the original chance.',
      ),
      workpad('(2/3)*(1/2)'),
    ],
    experiment: vary(
      'Red counters',
      2,
      1,
      8,
      'Keep one blue counter. Predict which method makes two reds more likely. What happens without replacement when only one red is available?',
      (r) => [
        evaluatedFormula(`(${r}/${r + 1})*(${r - 1}/${r})`, 'Two reds without replacement'),
        evaluatedFormula(`(${r}/${r + 1})^2`, 'Two independent draws with replacement'),
      ],
    ),
  },
} satisfies Record<string, LessonContent>;
