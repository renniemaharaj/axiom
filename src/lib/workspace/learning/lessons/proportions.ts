import { rateWall } from '../preparation/quantity-checks';
import { strip, table, bar } from '../illustrations';
import { formula, text } from '../../references/content';
import { vary } from '../number-exploration';
import { evaluatedFormula, notation, workpad, type LessonContent } from './blocks';

export const proportionsLessons = {
  ratios: {
    theory: [
      text(
        'A recipe says red to blue is 2 : 3. For every two measures of red there are three of blue. Red divided by blue is two thirds; red divided by the whole is two fifths. The order and the referent matter as much as the numbers.',
      ),
      strip([2, 3], ['2 red', '3 blue'], 'Two red measures beside three blue measures'),
      text(
        'Read across the dividing line for red to blue. Trace from end to end for the whole. The same two red measures have a different denominator in the two readings.',
      ),
      notation('ratio', 'fraction'),
      text(
        'Scaling every term of a ratio by the same positive factor keeps the mixture unchanged. Dividing both counts in 8 : 12 by their greatest common factor gives 2 : 3. Adding the same amount to each does not generally preserve the comparison.',
      ),
    ],
    demonstration: [
      text(
        'Share 35 counters in the ratio 2 : 3. Five equal shares must use all 35, so one share is seven counters.',
      ),
      formula('2*(35/5)=14', 'First allocation'),
      formula('3*(35/5)=21', 'Second allocation'),
      bar(14, 35),
      formula('14/35=40%', 'Part to whole, not red to blue'),
    ],
    experiment: vary(
      'Measures per share',
      2,
      1,
      12,
      'Scale the recipe. Which comparison remains two thirds? Which remains two fifths?',
      (k) => [
        {
          kind: 'table',
          label: 'Paint mixture',
          headings: ['Red', 'Blue', 'Total'],
          rows: [[String(2 * k), String(3 * k), String(5 * k)]],
        },
        formula(`${2 * k}/${3 * k}=2/3`, 'Red relative to blue'),
        formula(`${2 * k}/${5 * k}=2/5`, 'Red relative to all paint'),
      ],
    ),
  },
  rates: {
    theory: [
      text(
        'A rate compares quantities with units, such as kilometres per hour. Normalise a journey to one hour by dividing both distance and time by the hours travelled. Distance divided by elapsed time gives average speed, even if the speed changed during the journey.',
      ),
      table(
        'Repeat a steady journey',
        ['Time (h)', 'Distance (km)'],
        [
          ['½', '6'],
          ['1', '12'],
          ['2', '24'],
        ],
      ),
      text(
        'Read down either column as time passes. Read across a row to pair a distance with the time it actually took.',
      ),
      text(
        'To convert a unit, multiply by a ratio of equal quantities. There are 1000 metres per kilometre and 3600 seconds per hour. Match units so the original ones cancel.',
      ),
    ],
    demonstration: [
      formula('18/1.5=12', '18 km in 1.5 h: average speed in km/h'),
      formula('12*1000/3600=10/3', 'Same speed in metres per second'),
      text(
        'A rate times a duration gives the distance if the rate is constant, or if it is the average for that duration.',
      ),
    ],
    experiment: vary(
      'Minutes travelled',
      15,
      1,
      60,
      'Ride at a steady 12 km/h. Predict the distance after half an hour. How does converting minutes to hours change the number but not the journey?',
      (m) => [
        evaluatedFormula(`${m}/60`, 'Duration in hours'),
        evaluatedFormula(`12*(${m}/60)`, 'Distance in kilometres'),
        formula(`(${m}/5)*1000=${200 * m}`, 'Same distance in metres'),
      ],
    ),
  },
  'direct-inverse': {
    theory: [
      text(
        'At fixed speed, doubling the time doubles the distance: distance divided by time stays fixed. This is direct proportion, y = kx. Merely increasing together is not enough: a taxi fare with a fixed starting fee need not double when distance doubles.',
      ),
      rateWall,
      table(
        'A fixed fee changes the pattern',
        ['Distance (km)', 'Trip at 2 per km', 'With a starting fee of 3'],
        [
          ['1', '2', '5'],
          ['2', '4', '7'],
        ],
      ),
      text(
        'For a fixed nonzero distance, doubling the speed halves the travel time. The product of speed and time stays fixed. This is inverse proportion, y = k/x with x nonzero.',
      ),
    ],
    demonstration: [
      formula('12*2=24', '12 km/h for 2 hours'),
      formula('24*1=24', 'Twice the speed for half the time'),
      workpad('24/x'),
    ],
    experiment: vary(
      'Speed in km/h',
      12,
      1,
      48,
      'Predict the effect of doubling speed, first with time fixed and then with distance fixed. Look for the constant quotient or product.',
      (v) => [
        formula(`${v}*2=${2 * v}`, 'Distance in two hours (km)'),
        evaluatedFormula(`24/${v}`, 'Hours to cover 24 km'),
        formula(`${v}*(24/${v})=24`, 'Speed × time on the fixed route'),
      ],
    ),
  },
} satisfies Record<string, LessonContent>;
