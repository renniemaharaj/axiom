export interface ConceptDefinition<Id extends string = ConceptId> {
  title: string;
  summary: string;
  requires?: readonly Id[];
  related?: readonly Id[];
  proofRequires?: readonly Id[];
}

const definitions = {
  'what-is-a-number': {
    title: 'What is a number?',
    summary: 'A number can represent a quantity, an order or a value.',
  },
  'zero-and-succession': {
    title: 'Zero and succession',
    summary: 'Zero counts an empty collection. Each natural number has a successor, one greater.',
    requires: ['what-is-a-number'],
    related: ['addition-subtraction'],
  },
  'number-line': {
    title: 'The number line',
    summary: 'A straight line represents numbers in order. Values increase to the right.',
    requires: ['zero-and-succession'],
    related: ['equality-inequality', 'real-numbers'],
  },
  integers: {
    title: 'Integers and negative numbers',
    summary: 'Integers include zero and both positive and negative whole numbers.',
    requires: ['number-line'],
    related: ['natural-integer', 'absolute-value'],
  },
  parity: {
    title: 'Even and odd numbers',
    summary: 'An even integer makes complete pairs. An odd integer leaves one unpaired.',
    requires: ['integers'],
    related: ['multiplication-division', 'divisibility', 'primes'],
  },
  notation: {
    title: 'Mathematical symbols and notation',
    summary: 'A symbol can have different meanings depending on where it appears.',
    requires: ['what-is-a-number'],
    related: ['reading-expressions', 'notation-in-context', 'axiom-notation', 'equality-inequality'],
  },
  'equality-inequality': {
    title: 'Equality and inequality',
    summary: 'Equality compares values that are the same. Inequalities describe their order.',
    requires: ['number-line'],
    related: ['notation', 'algebra-expressions'],
  },
  'addition-subtraction': {
    title: 'Addition and subtraction',
    summary: 'Addition combines quantities. Subtraction measures a difference or removes a quantity.',
    requires: ['integers', 'equality-inequality'],
    related: ['multiplication-division'],
  },
  'multiplication-division': {
    title: 'Multiplication and division',
    summary: 'Multiplication combines equal groups. Division finds a group size or a number of groups.',
    requires: ['addition-subtraction'],
    related: ['factors', 'multiplication-chart'],
  },
  factors: {
    title: 'Factors and multiples',
    summary: 'A nonzero integer is a factor of a number if it divides that number with no remainder.',
    requires: ['multiplication-division'],
    related: ['primes', 'divisibility', 'parity'],
  },
  primes: {
    title: 'Prime and composite numbers',
    summary:
      'A prime is an integer greater than 1 with exactly two positive divisors. A composite has more.',
    requires: ['factors'],
    related: ['divisibility', 'parity'],
  },
  divisibility: {
    title: 'Divisibility rules',
    summary: 'Digit patterns can show whether an integer is divisible by a given positive divisor.',
    requires: ['factors'],
    related: ['parity', 'primes'],
  },
  'fractions-decimals': {
    title: 'Fractions and decimals',
    summary: 'Fractions and decimals can express the same value using different notation.',
    requires: ['multiplication-division'],
    related: ['equivalent-fractions', 'notation-in-context', 'rational-numbers', 'axiom-notation'],
  },
  exponents: {
    title: 'Powers and exponents',
    summary: 'A positive whole-number exponent counts how many times the base appears as a factor.',
    requires: ['multiplication-division'],
    related: ['radicals', 'perfect-powers'],
  },
  radicals: {
    title: 'Roots and radicals',
    summary: 'The square root of a nonnegative number is the nonnegative value whose square equals it.',
    requires: ['exponents'],
    related: ['irrational-numbers', 'perfect-powers', 'complex-numbers'],
  },
  precedence: {
    title: 'Order of operations',
    summary: 'Grouping sets the scope. Evaluate powers before products and sums.',
    requires: ['addition-subtraction', 'multiplication-division', 'exponents', 'radicals'],
    related: ['notation'],
  },
  'natural-integer': {
    title: 'Natural numbers and integers',
    summary: 'Axiom includes zero in the natural numbers. All natural numbers are integers.',
    requires: ['zero-and-succession', 'integers'],
    related: ['rational-numbers', 'number-systems'],
  },
  'rational-numbers': {
    title: 'Rational numbers',
    summary: 'A rational number is a quotient of two integers with a nonzero denominator.',
    requires: ['natural-integer', 'multiplication-division', 'fractions-decimals'],
    related: ['irrational-numbers', 'number-systems'],
  },
  'irrational-numbers': {
    title: 'Irrational numbers',
    summary: 'An irrational number is real and cannot be written as a quotient of two integers.',
    requires: ['rational-numbers', 'radicals', 'number-line'],
    proofRequires: ['algebra-expressions', 'parity', 'proof-by-contradiction'],
    related: ['real-numbers', 'perfect-powers'],
  },
  'real-numbers': {
    title: 'Real numbers',
    summary: 'The real numbers combine rational and irrational values and fill the number line.',
    requires: ['number-line', 'rational-numbers', 'irrational-numbers'],
    related: ['complex-numbers', 'number-systems'],
  },
  'complex-numbers': {
    title: 'Imaginary and complex numbers',
    summary: 'A complex number has the form a + bi, where a and b are real and i squared is −1.',
    requires: ['real-numbers', 'exponents'],
    related: ['radicals', 'number-systems', 'coordinates-graphs'],
  },
  'perfect-powers': {
    title: 'Perfect squares and cubes',
    summary: 'Perfect squares and cubes are second and third powers of integers.',
    requires: ['exponents', 'natural-integer'],
    related: ['radicals', 'number-patterns'],
  },
  'number-patterns': {
    title: 'Special numbers and patterns',
    summary:
      'Triangular numbers count dots in triangular rows. Perfect numbers equal the sum of their proper positive divisors.',
    requires: ['factors', 'natural-integer'],
    related: ['perfect-powers', 'primes'],
  },
  'absolute-value': {
    title: 'Absolute value',
    summary: 'Absolute value gives the distance from zero on the number line.',
    requires: ['integers'],
    related: ['number-line', 'notation-in-context'],
  },
  'axiom-notation': {
    title: 'Axiom shift and normalization notation',
    summary:
      'Axiom uses decimal shifts and paired-factor normalization as shorthand for conventional arithmetic.',
    requires: ['exponents', 'fractions-decimals', 'multiplication-division'],
    related: ['notation', 'factors'],
  },
  'proof-by-contradiction': {
    title: 'Proof by contradiction',
    summary: 'Assume the opposite of the claim and derive an impossibility from that assumption.',
    requires: ['equality-inequality'],
    related: ['irrational-numbers'],
  },
  'algebra-expressions': {
    title: 'Expressions and equations',
    summary: 'Variables stand for values. An equation states that two expressions have equal values.',
    requires: ['precedence', 'equality-inequality'],
    related: ['algebra-area', 'coordinates-graphs'],
  },
  'algebra-area': {
    title: 'Algebraic area',
    summary:
      'Splitting a rectangle into pieces illustrates distribution of multiplication over addition.',
    requires: ['algebra-expressions', 'multiplication-division'],
    related: ['shapes-measurements'],
  },
  'coordinates-graphs': {
    title: 'Coordinates and graphs',
    summary:
      'Coordinates locate points. A function graph gives one output for each input in its domain.',
    requires: ['number-line', 'algebra-expressions'],
    related: ['complex-numbers', 'notation-in-context', 'direct-inverse'],
  },
  'shapes-measurements': {
    title: 'Shapes and measurements',
    summary: 'Perimeter measures length around a shape. Area measures its two-dimensional extent.',
    requires: ['multiplication-division', 'exponents'],
    related: ['algebra-area', 'triangle-classification'],
  },
  'triangle-classification': {
    title: 'Triangle classifications',
    summary: 'Triangles can be classified by equal sides and by the sizes of their angles.',
    requires: ['shapes-measurements', 'equality-inequality'],
    related: ['right-triangle', 'pythagoras'],
  },
  pythagoras: {
    title: 'Pythagorean theorem',
    summary: 'In a right triangle, the squared hypotenuse equals the sum of the squared legs.',
    requires: ['triangle-classification', 'exponents', 'radicals'],
    related: ['right-triangle'],
  },
  'right-triangle': {
    title: 'Right triangles',
    summary: 'A right triangle has a 90° angle. The hypotenuse is opposite that angle.',
    requires: ['triangle-classification'],
    related: ['pythagoras', 'trig-expressions'],
  },
  'trig-expressions': {
    title: 'Trigonometric expressions',
    summary: 'Sine, cosine and tangent link an angle to ratios of sides in a right triangle.',
    requires: ['right-triangle', 'fractions-decimals'],
    related: ['coordinates-graphs'],
  },
  'symbolic-transformations': {
    title: 'Branches and symbolic transformations',
    summary: 'Equivalent expression steps preserve value wherever both expressions are defined.',
    requires: ['algebra-expressions'],
    related: ['axiom-notation'],
  },
  'number-systems': {
    title: 'Number types overview',
    summary: 'Natural, integer, rational, irrational, real and complex numbers describe different sets.',
    related: ['natural-integer', 'real-numbers', 'complex-numbers'],
  },
  'reading-expressions': {
    title: 'Reading and translating expressions',
    summary: 'Identify the outer operation to describe an expression without evaluating it.',
    requires: ['notation'],
    related: ['precedence', 'algebra-expressions'],
  },
  'notation-in-context': {
    title: 'When notation changes meaning',
    summary:
      'The same mark can encode different structures. Read the surrounding syntax and identify the objects first.',
    requires: ['reading-expressions'],
    related: ['absolute-value', 'coordinates-graphs', 'fractions-decimals', 'exponents'],
  },
  'equivalent-fractions': {
    title: 'Units and equivalent fractions',
    summary: 'Repartitioning the same whole changes the count and size of its parts, not the quantity.',
    requires: ['fractions-decimals', 'factors'],
    related: ['rational-numbers', 'notation-in-context'],
  },
  'fraction-sums': {
    title: 'Adding and subtracting fractions',
    summary: 'Use equal-sized parts of the same whole before combining their counts.',
    requires: ['equivalent-fractions'],
    related: ['fraction-products'],
  },
  'fraction-products': {
    title: 'Multiplying and dividing fractions',
    summary:
      'Multiplication scales a quantity; division can count how many portions of a given size fit.',
    requires: ['equivalent-fractions'],
    related: ['percent-operators'],
  },
  'decimal-place': {
    title: 'Decimal place value and arithmetic',
    summary:
      'Decimal digits count powers of ten. Division either finishes or returns to a previous remainder.',
    requires: ['equivalent-fractions'],
    related: ['rational-numbers'],
  },
  'percent-operators': {
    title: 'Percentages as operators',
    summary:
      'A percentage is a factor measured in hundredths. The base quantity determines what it scales.',
    requires: ['decimal-place', 'fraction-products'],
    related: ['axiom-notation', 'ratios'],
  },
  'percent-change': {
    title: 'Changing and recovering a percentage base',
    summary:
      'A change multiplies the base by a factor. Undo it by division; compose changes by multiplication.',
    requires: ['percent-operators'],
    related: ['direct-inverse'],
  },
  ratios: {
    title: 'Ratios and proportional sharing',
    summary:
      'A ratio records relative amounts in a specified order. The sum of the parts gives the share count.',
    requires: ['equivalent-fractions', 'multiplication-division'],
    related: ['percent-operators'],
  },
  rates: {
    title: 'Unit rates and conversion',
    summary: 'A unit rate compares quantities per one unit of the denominator. Keep the units attached.',
    requires: ['ratios', 'decimal-place'],
    related: ['direct-inverse'],
  },
  'direct-inverse': {
    title: 'Direct and inverse proportion',
    summary:
      'Look for a constant quotient in direct proportion and a constant product in inverse proportion.',
    requires: ['rates'],
    related: ['algebra-expressions', 'coordinates-graphs'],
  },
  'data-frequency': {
    title: 'Collecting and counting data',
    summary: 'Choose the observational unit and collection method before comparing counts or shares.',
    requires: ['ratios'],
    related: ['probability'],
  },
  'centre-spread': {
    title: 'Centre, quartiles and spread',
    summary: 'Centre describes a typical value; spread describes differences within an ordered sample.',
    requires: ['data-frequency', 'fraction-sums'],
    related: ['cumulative-frequency'],
  },
  'grouped-data': {
    title: 'Grouped data and histograms',
    summary: 'A histogram encodes group frequency by area, not necessarily by height.',
    requires: ['data-frequency', 'rates'],
    related: ['cumulative-frequency'],
  },
  'cumulative-frequency': {
    title: 'Cumulative frequencies and percentiles',
    summary:
      'Running totals count observations below successive boundaries. Differences recover the original frequencies.',
    requires: ['grouped-data', 'centre-spread'],
    related: ['percent-operators'],
  },
  probability: {
    title: 'Probability and combined events',
    summary:
      'Count equally likely outcomes or combine probabilities, accounting for overlap and dependence.',
    requires: ['data-frequency', 'fraction-products'],
    related: ['percent-operators'],
  },
  'multiplication-chart': {
    title: 'Multiplication chart',
    summary: 'Each cell is the product of its row and column headings.',
    requires: ['multiplication-division'],
  },
  'integer-operations': {
    title: 'Integer operations',
    summary: 'Explore integer addition and subtraction with signed quantities.',
    requires: ['addition-subtraction'],
  },
} as const satisfies Record<string, ConceptDefinition<string>>;

export type ConceptId = keyof typeof definitions;
export const concepts: Record<ConceptId, ConceptDefinition> = definitions;

export function conceptById(id: string): ConceptDefinition | undefined {
  const catalog: Readonly<Record<string, ConceptDefinition | undefined>> = concepts;
  return Object.hasOwn(catalog, id) ? catalog[id] : undefined;
}
