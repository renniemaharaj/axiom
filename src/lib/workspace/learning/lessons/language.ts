import { grid, table, machine } from '../illustrations';
import { formula, list, text } from '../../references/content';
import { notation, workpad, type LessonContent } from './blocks';

export const languageLessons = {
  'reading-expressions': {
    theory: [
      text(
        'Read for structure before calculating. An expression names a value. An equation compares two expressions with an equals sign. A closed statement can be true or false; an open sentence such as x + 3 = 7 needs a value for x before you can decide.',
      ),
      formula('x+3', 'A name for a quantity: three more than x'),
      formula('x+3=7', 'A claim: that quantity equals seven'),
      text(
        'Syntax is the arrangement of symbols into complete expressions. A binary operator needs an operand on each side: “3 +” names no sum until the second operand is supplied. Ask what is being done to the whole expression. In “twice the sum of a number and three”, twice acts on the entire sum. In “three more than twice a number”, addition comes last.',
      ),
      formula('2*(x+3)', 'Twice [the sum of x and three]'),
      formula('2*x+3', '[Twice x] plus three'),
      notation('variable', 'group', 'multiply', 'equal', 'approximate'),
      text(
        'Equality is exact. Equivalent expressions give the same value for every allowed input on the same domain; agreeing at one input is not enough. Approximation deliberately loses precision: one third is approximately 0.33, not equal to it.',
      ),
    ],
    demonstration: [
      formula('x+x=2*x', 'Equivalent for every real x, not just when x happens to be two'),
      formula('2*(x+3)', 'Twice the sum of x and three'),
      formula('2*x+3', 'Three more than twice x'),
      text(
        'Multiplication binds more tightly than addition. Parentheses change its scope. A fraction bar also groups everything above it and everything below it.',
      ),
      formula('(x+3)/2', 'Half the sum of x and three'),
    ],
    experiment: [
      text(
        'Read this aloud as “subtract three from twice x”. Predict whether the result stays the same if you subtract three before doubling. Try x = 5 in each workpad.',
      ),
      workpad('2*x-3'),
      workpad('2*(x-3)'),
      text(
        'Subtraction groups left to right: “ten minus four minus one” removes both amounts. Grouping the last two terms instead removes their difference. This is why regrouping subtraction is not an associative law.',
      ),
    ],
  },
  'notation-in-context': {
    theory: [
      text(
        'Notational overloading means using the same mark for different mathematical meanings. To choose a reading, ask: What kinds of objects are named? Where is the mark placed? Which convention is in use?',
      ),
      list('Read the parentheses', [
        'If x is a scalar, x(2) means x times two. This is implicit multiplication: the multiplication sign is omitted, not a new kind of product.',
        'If f is a function, f(2) asks for its output at two. It does not multiply f by two.',
        '(2 + 3) encloses a single grouped sum. On a graph (2, 3) is an ordered pair. In interval notation (2, 3) is all real values strictly between the endpoints. The comma alone cannot decide.',
      ]),
      table(
        'Same marks, different instructions',
        ['Read', 'Given', 'Do'],
        [
          ['x(2)', 'x is a number', 'Take two copies of x'],
          ['f(2)', 'f adds one', 'Send 2 through the rule: out comes 3'],
        ],
      ),
      grid(2, 3),
      machine(2, 'Add one', 3),
      text(
        'For x equal to three, the two rows picture x(2). The function instruction above has no rows to count: its output is decided by the named rule.',
      ),
      table(
        'What do parentheses enclose?',
        ['Writing', 'Context', 'Reading'],
        [
          ['(2 + 3)', 'Calculation', 'One sum, treated as a unit'],
          ['(2, 3)', 'Point in a plane', 'Go 2 across and 3 up'],
          ['(2, 3)', 'Open interval', 'Every real position between 2 and 3, excluding the ends'],
        ],
      ),
      list('Use position and object type', [
        'In 5 − (−2), the outer minus subtracts two operands (binary); the inner minus takes the opposite of one operand (unary).',
        'Bars around a real number give its distance from zero. Around a finite set they count distinct elements: |{2, 5}| is two.',
        'A superscript 2 on a scalar squares it. On an invertible function, f⁻¹ conventionally names the inverse function, not its reciprocal.',
      ]),
      formula('5-(-2)', 'Read from outside in: subtract [the opposite of two]'),
      text(
        'Three quarters of a litre names a quantity; three litres shared among four people gives a quotient; three red tiles for every four blue gives a red-to-blue ratio of 3/4. These are uses of the same quotient, not three unrelated operations. Always identify the denominator’s referent.',
      ),
    ],
    demonstration: [
      text(
        'Suppose x is a number and f doubles its input and then adds one. For x = 3, the first display is the product x(2); the second shows what the rule for f does at 2. Read the meaning before comparing results.',
      ),
      formula('3*2', 'Two copies of the scalar'),
      machine(2, 'Double, add 1', 5),
      formula('2*2+1', 'Output of the given function at two'),
      notation(
        'subtract',
        'negate',
        'abs',
        'cardinality',
        'function-call',
        'open-interval',
        'fraction',
        'power',
      ),
    ],
    experiment: [
      text(
        'Predict the sign of the outer difference if x is positive. Substitute 2, then −2 from the first step. Which minus still means “opposite” even when the result of that operation is positive?',
      ),
      workpad('5-(-x)'),
      text(
        'Now interpret (2, 3) first as a point, then as an interval. Could you ask whether 2.5 belongs to it in both readings? Membership is a question about the interval; the point names a location.',
      ),
    ],
  },
} satisfies Record<string, LessonContent>;
