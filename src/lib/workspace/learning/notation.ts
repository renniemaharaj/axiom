import { walk, type Expr } from '../../engine/mathematics/expression';
import type { ConceptId } from './concepts';

export interface NotationEntry {
  id: string;
  symbol: string;
  name: string;
  explanation: string;
  meaning: string;
  contexts: readonly string[];
  examples: readonly string[];
  reference: ConceptId;
  prerequisites: readonly ConceptId[];
  related: readonly ConceptId[];
  classification: 'conventional' | 'axiom';
  operators: readonly string[];
}

const entries = new Map<string, NotationEntry>();
const operations = new Map<string, NotationEntry>();

export function registerNotation(entry: NotationEntry): void {
  if (entries.has(entry.id) || entry.operators.some((operator) => operations.has(operator))) {
    throw new Error('Duplicate notation ' + entry.id);
  }

  entries.set(entry.id, entry);
  for (const operator of entry.operators) operations.set(operator, entry);
}

type NotationDetails = Pick<NotationEntry, 'symbol' | 'name' | 'explanation' | 'meaning' | 'reference'>;

function define(
  id: string,
  details: NotationDetails,
  examples: readonly string[],
  context: string,
  operators: readonly string[],
  prerequisites: readonly ConceptId[] = [],
  related: readonly ConceptId[] = [],
  classification: NotationEntry['classification'] = 'conventional',
) {
  registerNotation({
    id,
    ...details,
    contexts: [context],
    examples,
    operators,
    prerequisites,
    related,
    classification,
  });
}

define(
  'add',
  {
    symbol: '+',
    name: 'Addition',
    explanation: 'Combine quantities or add a signed change.',
    meaning: 'The sum of two terms.',
    reference: 'addition-subtraction',
  },
  ['3+2=5'],
  'Arithmetic',
  ['+'],
  ['what-is-a-number'],
);
define(
  'subtract',
  {
    symbol: '−',
    name: 'Subtraction',
    explanation: 'Remove a quantity or find the difference.',
    meaning: 'The difference between two terms.',
    reference: 'addition-subtraction',
  },
  ['7-3=4'],
  'Between two terms',
  ['-'],
  ['integers'],
);
define(
  'negate',
  {
    symbol: '−',
    name: 'Unary negation',
    explanation: 'Take the opposite of a value.',
    meaning: 'The additive inverse of one term.',
    reference: 'integers',
  },
  ['-(3)=-3'],
  'Before one term',
  ['neg'],
  ['number-line'],
  ['addition-subtraction'],
);
define(
  'multiply',
  {
    symbol: '×',
    name: 'Multiplication',
    explanation: 'Find a product. Adjacent factors can also indicate multiplication.',
    meaning: 'The product of two factors.',
    reference: 'multiplication-division',
  },
  ['3*4=12', '2x=2*x'],
  'Arithmetic and algebra',
  ['*', '·'],
  ['addition-subtraction'],
  ['exponents'],
);
define(
  'divide',
  {
    symbol: '÷',
    name: 'Division',
    explanation: 'Split into equal groups or count how many groups fit.',
    meaning: 'The quotient of a dividend and a nonzero divisor.',
    reference: 'multiplication-division',
  },
  ['12÷3=4'],
  'Arithmetic',
  [':'],
  ['multiplication-division'],
  ['fractions-decimals'],
);
define(
  'fraction',
  {
    symbol: '⁄',
    name: 'Fraction bar',
    explanation: 'Divide the numerator by the denominator.',
    meaning: 'A quotient written with numerator above denominator.',
    reference: 'fractions-decimals',
  },
  ['3/4=0.75', '1 1/2=1.5'],
  'Fractions and mixed numbers',
  ['/', 'mixed'],
  ['multiplication-division'],
  ['rational-numbers', 'notation-in-context', 'ratios'],
);
define(
  'equal',
  {
    symbol: '=',
    name: 'Equality',
    explanation: 'Both sides have the same value.',
    meaning: 'A relation between equal expressions.',
    reference: 'equality-inequality',
  },
  ['2+3=5'],
  'Equations and identities',
  ['='],
  ['what-is-a-number'],
);
define(
  'ratio',
  {
    symbol: 'a : b',
    name: 'Ratio',
    explanation: 'In a red-to-blue ratio of 2 : 3, two measures of red go with three measures of blue.',
    meaning: 'Compare the terms in the stated order, not the first term with the whole.',
    reference: 'ratios',
  },
  [],
  'Relative amounts',
  [],
  ['fractions-decimals'],
  ['notation-in-context', 'rates'],
);

// These are readings of written notation, not new expression-engine operators.
for (const [id, symbol, name, explanation, meaning, context, related] of [
  [
    'cardinality',
    '|S|',
    'Cardinality',
    'For a finite set S, count its distinct elements. For example, |{2, 5}| is two.',
    'Size of a set, not the magnitude of a number.',
    'Sets',
    'absolute-value',
  ],
  [
    'function-call',
    'f(2)',
    'Function application',
    'When f names a function, f(2) is its output at input two.',
    'Apply the named rule; do not multiply by its name.',
    'Functions',
    'coordinates-graphs',
  ],
  [
    'open-interval',
    '(a, b)',
    'Open interval',
    'With real endpoints a < b, the open interval contains every real number strictly between them.',
    'A set of values, not a single point with two coordinates.',
    'Intervals',
    'number-line',
  ],
] as const)
  define(
    id,
    { symbol, name, explanation, meaning, reference: 'notation-in-context' },
    [],
    context,
    [],
    ['notation'],
    [related],
  );

define(
  'approximate',
  {
    symbol: '≈',
    name: 'Approximately equal',
    explanation: 'The value has been rounded or estimated, not preserved exactly.',
    meaning: 'Close at the stated precision.',
    reference: 'reading-expressions',
  },
  ['1/3 ≈ 0.33'],
  'Two decimal places',
  [],
  ['notation'],
  ['decimal-place'],
);

define(
  'not-equal',
  {
    symbol: '≠',
    name: 'Not equal',
    explanation: 'The values differ.',
    meaning: 'Negation of equality.',
    reference: 'equality-inequality',
  },
  ['3 ≠ 5'],
  'Written comparisons',
  [],
  ['what-is-a-number'],
);
for (const [id, symbol, name, example, operators] of [
  ['less', '<', 'Less than', '2<5', ['<']],
  ['greater', '>', 'Greater than', '7>3', ['>']],
  ['at-most', '≤', 'Less than or equal to', '5≤5', ['<=', '≤']],
  ['at-least', '≥', 'Greater than or equal to', '7≥5', ['>=', '≥']],
] as const) {
  define(
    id,
    {
      symbol,
      name,
      explanation: 'Read the comparison from left to right.',
      meaning: name,
      reference: 'equality-inequality',
    },
    [example],
    'Ordered values and inequalities',
    operators,
    ['number-line'],
  );
}

define(
  'group',
  {
    symbol: '( )',
    name: 'Parentheses',
    explanation: 'Treat the enclosed expression as a group.',
    meaning: 'Grouping controls the scope of operations.',
    reference: 'precedence',
  },
  ['(2+3)*4=20'],
  'Grouped expressions',
  ['group'],
  ['addition-subtraction'],
);
define(
  'power',
  {
    symbol: 'aⁿ',
    name: 'Power',
    explanation: 'For a positive integer exponent, repeat the base as a factor.',
    meaning: 'The base raised to the indicated exponent.',
    reference: 'exponents',
  },
  ['2^3=8'],
  'Powers and powers of ten',
  ['^'],
  ['multiplication-division'],
  ['radicals'],
);
define(
  'root',
  {
    symbol: '√',
    name: 'Square root',
    explanation: 'Find the nonnegative value whose square is the radicand.',
    meaning: 'The principal square root.',
    reference: 'radicals',
  },
  ['sqrt(9)=3'],
  'Nonnegative real radicands',
  ['sqrt'],
  ['exponents'],
  ['irrational-numbers'],
);
define(
  'abs',
  {
    symbol: '|a|',
    name: 'Absolute value',
    explanation:
      'Measure how far a real number is from zero. In an expression, type abs followed by the value in parentheses.',
    meaning: 'Nonnegative magnitude on the number line.',
    reference: 'absolute-value',
  },
  ['abs(-3)=3'],
  'Real numbers',
  ['abs'],
  ['number-line'],
);
define(
  'percent',
  {
    symbol: '%',
    name: 'Percentage',
    explanation: 'Read as “per hundred.”',
    meaning: 'Divide the preceding value by 100.',
    reference: 'fractions-decimals',
  },
  ['25%=0.25', '25%*240=60'],
  'Proportions and rates',
  ['%'],
  ['multiplication-division'],
  ['axiom-notation'],
);
define(
  'variable',
  {
    symbol: 'x',
    name: 'Variable',
    explanation: 'A letter can stand for a changing or unknown value.',
    meaning: 'A placeholder for a value.',
    reference: 'algebra-expressions',
  },
  ['x+2=5'],
  'Algebra and functions',
  [],
  ['what-is-a-number'],
);
define(
  'pi',
  {
    symbol: 'π',
    name: 'Pi',
    explanation: 'Divide a circle’s circumference by its diameter.',
    meaning: 'The same irrational constant for every circle.',
    reference: 'irrational-numbers',
  },
  ['π ≈ 3.14159'],
  'Geometry and radians',
  [],
  ['rational-numbers'],
  ['trig-expressions'],
);
define(
  'e',
  {
    symbol: 'e',
    name: 'Euler’s number',
    explanation: 'A fixed irrational constant used as the base of natural exponential growth.',
    meaning: 'The base of the natural exponential function.',
    reference: 'irrational-numbers',
  },
  ['e ≈ 2.71828'],
  'Exponential functions',
  [],
  ['exponents'],
  ['coordinates-graphs'],
);
define(
  'imaginary-unit',
  {
    symbol: 'i',
    name: 'Imaginary unit',
    explanation: 'Introduce a value whose square is negative one.',
    meaning: 'The unit used for the imaginary part of a complex number.',
    reference: 'complex-numbers',
  },
  ['i² = −1'],
  'Complex-number notation',
  [],
  ['exponents'],
);
for (const [id, symbol, name, explanation, reference, example] of [
  [
    'natural',
    'ℕ',
    'Natural numbers',
    'Axiom includes 0 and the positive whole numbers.',
    'natural-integer',
    '0 ∈ ℕ',
  ],
  [
    'integer',
    'ℤ',
    'Integers',
    'Whole numbers of either sign, together with zero.',
    'integers',
    '−3 ∈ ℤ',
  ],
  [
    'rational',
    'ℚ',
    'Rational numbers',
    'Quotients of integers with a nonzero denominator.',
    'rational-numbers',
    '1/2 ∈ ℚ',
  ],
  ['real', 'ℝ', 'Real numbers', 'All values represented on the number line.', 'real-numbers', '√2 ∈ ℝ'],
  [
    'complex',
    'ℂ',
    'Complex numbers',
    'All numbers of the form a + bi for real a and b.',
    'complex-numbers',
    '2 + 3i ∈ ℂ',
  ],
  [
    'member',
    '∈',
    'Set membership',
    'The value on the left belongs to the set on the right.',
    'number-systems',
    '7 ∈ ℕ',
  ],
] as const) {
  define(
    id,
    { symbol, name, explanation, meaning: explanation, reference },
    [example],
    'Number-set notation',
    [],
    ['what-is-a-number'],
  );
}

for (const [id, symbol, name, meaning, example] of [
  ['sin', 'sin', 'Sine', 'Opposite leg divided by hypotenuse.', 'sin(30°)=1/2'],
  ['cos', 'cos', 'Cosine', 'Adjacent leg divided by hypotenuse.', 'cos(60°)=1/2'],
  ['tan', 'tan', 'Tangent', 'Opposite leg divided by adjacent leg.', 'tan(45°)=1'],
  ['arcsin', 'arcsin', 'Inverse sine', 'Principal angle whose sine equals the input.', 'arcsin(1)=π/2'],
  [
    'arccos',
    'arccos',
    'Inverse cosine',
    'Principal angle whose cosine equals the input.',
    'arccos(1)=0',
  ],
  [
    'arctan',
    'arctan',
    'Inverse tangent',
    'Principal angle whose tangent equals the input.',
    'arctan(0)=0',
  ],
  ['degrees', '°', 'Degrees', 'A full turn measures 360 degrees.', '180°'],
  ['radians', 'rad', 'Radians', 'A full turn measures 2π radians.', 'π rad'],
  ['angle', 'angle', 'Angle', 'Constructs an angle from its measure.', 'angle(45°)'],
] as const) {
  define(
    id,
    { symbol, name, explanation: meaning, meaning, reference: 'trig-expressions' },
    [example],
    'Angles and trigonometry',
    [id === 'degrees' ? '°' : id === 'radians' ? 'rad' : id],
    ['right-triangle'],
  );
}

define(
  'number-line-model',
  {
    symbol: '←─┼─→',
    name: 'Number line',
    explanation: 'Put numbers in order along a straight line.',
    meaning: 'Moving to the right increases the value.',
    reference: 'number-line',
  },
  ['−1 < 0', '0 < 1'],
  'Ordered numbers',
  [],
  ['what-is-a-number'],
);
define(
  'parity-labels',
  {
    symbol: 'even / odd',
    name: 'Parity',
    explanation: 'An even integer makes complete pairs. An odd integer leaves one unpaired.',
    meaning: 'Classifies integers by divisibility by 2.',
    reference: 'parity',
  },
  ['8=2*4', '7=2*3+1'],
  'Integer classification',
  [],
  ['integers'],
);
define(
  'or',
  {
    symbol: '∨',
    name: 'Logical or',
    explanation: 'At least one of the alternatives holds.',
    meaning: 'Disjunction of conditions or solutions.',
    reference: 'algebra-expressions',
  },
  ['x=-2 ∨ x=2'],
  'Alternative solutions',
  ['∨'],
  ['equality-inequality'],
);
define(
  'shift-left',
  {
    symbol: '<<x',
    name: 'Shift left',
    explanation: 'Move the decimal position left by x places.',
    meaning: 'Divide the value by 10 raised to x.',
    reference: 'axiom-notation',
  },
  ['240<<1=24', '240<<2=2.4'],
  'Decimal scaling and pending shifts',
  ['<<'],
  ['exponents'],
  ['fractions-decimals'],
  'axiom',
);
define(
  'shift-right',
  {
    symbol: 'x>>',
    name: 'Shift right',
    explanation: 'Move the decimal position right by x places.',
    meaning:
      'Multiply the value by 10 raised to x. In typed source the count comes before >> and the value after it.',
    reference: 'axiom-notation',
  },
  ['1>>2.4=24', '2>>2.4=240'],
  'Decimal scaling and pending shifts',
  ['>>'],
  ['exponents'],
  ['fractions-decimals'],
  'axiom',
);
define(
  'normalize',
  {
    symbol: '<<>>',
    name: 'Normalization',
    explanation:
      'Use Normalize paired factors to multiply one factor and divide another by the same nonzero amount.',
    meaning: 'Redistribute a factor while preserving the product.',
    reference: 'axiom-notation',
  },
  ['25*240=100*60', '100*60=6000'],
  'Paired factors in a product',
  [],
  ['factors'],
  ['multiplication-division'],
  'axiom',
);

export const notationById = (id: string): NotationEntry | undefined => entries.get(id);
export const allNotation = (): NotationEntry[] => [...entries.values()];

export function notationFor(node: Expr): NotationEntry | undefined {
  if (node.kind === 'operation') return operations.get(node.op);
  if (node.kind !== 'symbol') return undefined;
  const constants = new Map([
    ['π', 'pi'],
    ['pi', 'pi'],
    ['e', 'e'],
  ]);
  const meaning = constants.get(node.value) ?? 'variable';
  return entries.get(meaning);
}

export function notationIn(expression: Expr): NotationEntry[] {
  const used = walk(expression).flatMap((node) => notationFor(node) ?? []);
  return [...new Set(used)];
}
