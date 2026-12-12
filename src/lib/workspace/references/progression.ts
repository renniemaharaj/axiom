import { concepts, type ConceptId } from '../learning/concepts';

export interface Topic {
  title: string;
  reference: string;
  tools?: readonly string[] | undefined;
  geometry?: boolean;
}

export interface TopicGroup {
  id: string;
  title: string;
  category: string;
  topics: readonly (Topic & { reference: ConceptId })[];
}

function lesson(reference: ConceptId, tools?: readonly string[]) {
  return { title: concepts[reference].title, reference, ...(tools && { tools }) };
}

export const recapId = (group: string): string => 'recap-' + group;
export const recapTitle = 'Recap & knowledge test';

export const progression: readonly TopicGroup[] = [
  {
    id: 'numbers',
    title: 'Number foundations',
    category: 'Numbers',
    topics: [
      lesson('what-is-a-number'),
      lesson('zero-and-succession'),
      lesson('number-line', ['number-line']),
      lesson('integers'),
      lesson('parity'),
    ],
  },
  {
    id: 'language',
    title: 'Mathematical language and notation',
    category: 'Language',
    topics: [
      lesson('notation'),
      lesson('reading-expressions'),
      lesson('notation-in-context'),
      lesson('equality-inequality'),
    ],
  },
  {
    id: 'arithmetic',
    title: 'Arithmetic foundations',
    category: 'Arithmetic',
    topics: [
      lesson('addition-subtraction', ['blocks']),
      lesson('multiplication-division'),
      lesson('factors'),
      lesson('primes'),
      lesson('divisibility'),
      lesson('fractions-decimals', ['fraction-bar', 'fraction-circle']),
      lesson('exponents'),
      lesson('radicals'),
      lesson('precedence'),
    ],
  },
  {
    id: 'number-systems',
    title: 'Number systems and properties',
    category: 'Numbers',
    topics: [
      lesson('natural-integer'),
      lesson('rational-numbers'),
      lesson('irrational-numbers'),
      lesson('real-numbers'),
      lesson('complex-numbers'),
      lesson('perfect-powers'),
      lesson('number-patterns'),
    ],
  },
  {
    id: 'fraction-methods',
    title: 'Fractions, decimals and percentages',
    category: 'Fractions and percentages',
    topics: [
      lesson('equivalent-fractions'),
      lesson('fraction-sums'),
      lesson('fraction-products'),
      lesson('decimal-place'),
      lesson('percent-operators'),
      lesson('percent-change'),
    ],
  },
  {
    id: 'proportion',
    title: 'Ratios, proportions and rates',
    category: 'Proportion',
    topics: [lesson('ratios'), lesson('rates'), lesson('direct-inverse')],
  },
  {
    id: 'algebra',
    title: 'Algebra',
    category: 'Algebra',
    topics: [lesson('algebra-expressions', ['expression']), lesson('algebra-area', ['algebra-area'])],
  },
  {
    id: 'functions',
    title: 'Functions and graphs',
    category: 'Functions',
    topics: [lesson('coordinates-graphs', ['graph', 'plane'])],
  },
  {
    id: 'geometry',
    title: 'Geometry and measurement',
    category: 'Geometry',
    topics: [
      { ...lesson('shapes-measurements', ['rectangle', 'square', 'circle']), geometry: true },
      lesson('triangle-classification'),
      lesson('pythagoras'),
    ],
  },
  {
    id: 'statistics',
    title: 'Statistics and probability',
    category: 'Statistics and probability',
    topics: [
      lesson('data-frequency'),
      lesson('centre-spread'),
      lesson('grouped-data'),
      lesson('cumulative-frequency'),
      lesson('probability'),
    ],
  },
  {
    id: 'trigonometry',
    title: 'Trigonometry',
    category: 'Trigonometry',
    topics: [lesson('right-triangle'), lesson('trig-expressions', ['expression'])],
  },
  {
    id: 'advanced',
    title: 'Advanced mathematics',
    category: 'Advanced mathematics',
    topics: [lesson('symbolic-transformations', ['expression'])],
  },
];
