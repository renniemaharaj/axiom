export interface Topic {
  title: string;
  reference?: string;
  tools?: readonly string[];
  geometry?: boolean;
}

export interface TopicGroup {
  id: string;
  title: string;
  category: string;
  topics: readonly Topic[];
}

export const progression: readonly TopicGroup[] = [
  {
    id: 'numbers',
    title: 'Number foundations',
    category: 'Numbers',
    topics: [
      { title: 'What is a number?', reference: 'what-is-a-number' },
      { title: 'Zero and succession', reference: 'zero-and-succession' },
      { title: 'The number line', reference: 'number-line', tools: ['number-line'] },
      { title: 'Integers and negative numbers', reference: 'integers' },
      { title: 'Number systems', reference: 'number-systems' },
    ],
  },
  {
    id: 'arithmetic',
    title: 'Arithmetic',
    category: 'Arithmetic',
    topics: [
      { title: 'Integer operations', reference: 'integer-operations', tools: ['blocks'] },
      { title: 'Multiplication chart', reference: 'multiplication-chart' },
      { title: 'Fractions', tools: ['fraction-bar', 'fraction-circle'] },
    ],
  },
  {
    id: 'algebra',
    title: 'Algebra',
    category: 'Algebra',
    topics: [
      { title: 'Expressions and equations', tools: ['expression'] },
      { title: 'Algebraic area', tools: ['algebra-area'] },
    ],
  },
  {
    id: 'functions',
    title: 'Functions and graphs',
    category: 'Functions',
    topics: [{ title: 'Coordinates and graphs', tools: ['graph', 'plane'] }],
  },
  {
    id: 'geometry',
    title: 'Geometry and measurement',
    category: 'Geometry',
    topics: [
      { title: 'Shapes and measurements', geometry: true, tools: ['rectangle', 'square', 'circle'] },
      { title: 'Triangle classifications', reference: 'triangle-classification' },
      { title: 'Pythagorean theorem', reference: 'pythagoras' },
    ],
  },
  {
    id: 'trigonometry',
    title: 'Trigonometry',
    category: 'Trigonometry',
    topics: [
      { title: 'Right triangles', reference: 'right-triangle' },
      { title: 'Trigonometric expressions', tools: ['expression'] },
    ],
  },
  {
    id: 'advanced',
    title: 'Advanced mathematics',
    category: 'Advanced mathematics',
    topics: [{ title: 'Branches and symbolic transformations', tools: ['expression'] }],
  },
];
