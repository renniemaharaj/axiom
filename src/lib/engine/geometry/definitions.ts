import { operation, type Expr } from '../mathematics/expression';
import type { Dimension } from '../measurement/units';

export const shapeIds = [
  'square',
  'rectangle',
  'triangle',
  'parallelogram',
  'trapezium',
  'rhombus',
  'kite',
  'regular-polygon',
  'composite',
  'cube',
  'cuboid',
  'triangular-prism',
  'square-pyramid',
  'rectangular-pyramid',
] as const;

export type ShapeId = (typeof shapeIds)[number];
export type DerivationKind =
  'triangle-pair' | 'parallelogram-cut' | 'trapezium-pair' | 'decompose' | 'layers' | 'faces';
type Access = (key: string) => Expr;

interface Trees {
  node: (operator: string, ...args: Expr[]) => Expr;
  number: (value: number) => Expr;
  sum: (first: Expr, ...rest: Expr[]) => Expr;
  product: (first: Expr, ...rest: Expr[]) => Expr;
  difference: (a: Expr, b: Expr) => Expr;
  power: (a: Expr, exponent: number) => Expr;
  divide: (a: Expr, by: number) => Expr;
  rectangle: (a: Expr, b: Expr) => Expr;
  triangle: (a: Expr, height: Expr) => Expr;
  diagonal: (a: Expr, b: Expr) => Expr;
}

export function geometryTrees(next: () => string): Trees {
  const node = (operator: string, ...args: Expr[]) => operation(next(), operator, ...args);
  const number = (value: number): Expr => ({ id: next(), kind: 'number', value: String(value) });
  const sum = (first: Expr, ...rest: Expr[]) => rest.reduce((a, b) => node('+', a, b), first);
  const product = (first: Expr, ...rest: Expr[]) => rest.reduce((a, b) => node('·', a, b), first);
  const difference = (a: Expr, b: Expr) => node('-', a, b);
  const power = (a: Expr, exponent: number) => node('^', a, number(exponent));
  const divide = (a: Expr, by: number) => node('/', a, number(by));
  const rectangle = (a: Expr, b: Expr) => product(a, b);
  const triangle = (a: Expr, height: Expr) => divide(rectangle(a, height), 2);
  const diagonal = (a: Expr, b: Expr) => node('sqrt', sum(power(a, 2), power(b, 2)));

  return { node, number, sum, product, difference, power, divide, rectangle, triangle, diagonal };
}

export interface Recipe {
  needs: readonly string[];
  build: (read: Access, trees: Trees) => Expr;
  formal?: ((read: Access, trees: Trees) => Expr) | undefined;
}

interface Constraint extends Recipe {
  message: string;
}

export interface DimensionField {
  key: string;
  label: string;
  initial: string;
  dimension: Dimension;
}

export interface OutputDefinition {
  key: string;
  label: string;
  symbol: string;
  dimension: Dimension;
  recipes: readonly Recipe[];
}

export interface ShapeDefinition {
  id: ShapeId;
  name: string;
  dimension: 2 | 3;
  fields: readonly DimensionField[];
  outputs: readonly OutputDefinition[];
  constraints?: readonly Constraint[];
  derivations?: readonly DerivationKind[];
}

const field = (key: string, label: string, initial = '', dimension: Dimension = 1): DimensionField => ({
  key,
  label,
  initial,
  dimension,
});

const recipe = (keys: string, build: Recipe['build']): Recipe => ({ needs: keys.split(' '), build });
const constraint = (keys: string, message: string, build: Recipe['build']): Constraint => ({
  ...recipe(keys, build),
  message,
});

const output = (
  key: string,
  label: string,
  symbol: string,
  dimension: Dimension,
  ...recipes: Recipe[]
): OutputDefinition => ({ key, label, symbol, dimension, recipes });
const area = (...recipes: Recipe[]) => output('area', 'Area', 'A', 2, ...recipes);
const perimeter = (formula: Recipe) => output('perimeter', 'Perimeter', 'P', 1, formula);
const surface = (formula: Recipe) => output('surface', 'Surface area', 'S', 2, formula);
const lateral = (formula: Recipe) => output('lateral', 'Lateral area', 'S_l', 2, formula);
const volume = (formula: Recipe) => output('volume', 'Volume', 'V', 3, formula);
const base = (formula: Recipe) => output('base', 'Base area', 'B', 2, formula);

const squareArea = recipe('s', (d, t) => t.power(d('s'), 2));
const squarePerimeter = recipe('s', (d, t) => t.product(t.number(4), d('s')));
const rectangleArea = recipe('l w', (d, t) => t.rectangle(d('l'), d('w')));
const triangleArea = recipe('b h', (d, t) => t.triangle(d('b'), d('h')));
const trianglePerimeter = recipe('a b c', (d, t) => t.sum(d('a'), d('b'), d('c')));
const parallelArea = recipe('b h', (d, t) => t.rectangle(d('b'), d('h')));
const diagonalArea = recipe('d_1 d_2', (d, t) => t.triangle(d('d_1'), d('d_2')));
const doubledSides = (a: string, b: string) =>
  recipe(a + ' ' + b, (d, t) => t.product(t.number(2), t.sum(d(a), d(b))));
const triangleFields = [
  field('b', 'Base', '4'),
  field('h', 'Perpendicular height'),
  field('a', 'Side a', '3'),
  field('c', 'Side c', '5'),
  field('A', 'Angle A', '', 4),
  field('B', 'Angle B', '', 4),
  field('C', 'Angle C', '', 4),
  field('K', 'Area constraint', '', 2),
  field('P', 'Perimeter constraint'),
];

const triangularPrismConstraints = [
  ...[
    ['a', 'b', 'c'],
    ['a', 'c', 'b'],
    ['b', 'c', 'a'],
  ].map(([first = '', second = '', third = '']) =>
    constraint('a b c', 'Triangle sides must satisfy the triangle inequalities.', (d, t) =>
      t.node('>', t.sum(d(first), d(second)), d(third)),
    ),
  ),
  ...['a', 'c'].map((side) =>
    constraint(side + ' h', 'Perpendicular height cannot exceed a slanted side.', (d, t) =>
      t.node('<=', d('h'), d(side)),
    ),
  ),
  constraint('a b c h', 'Height is inconsistent with the three triangle sides.', (d, t) => {
    const twiceProjection = t.difference(
      t.sum(t.power(d('a'), 2), t.power(d('b'), 2)),
      t.power(d('c'), 2),
    );
    return t.node(
      '=',
      t.product(t.number(4), t.power(d('b'), 2), t.power(d('a'), 2)),
      t.sum(t.power(twiceProjection, 2), t.product(t.number(4), t.power(d('b'), 2), t.power(d('h'), 2))),
    );
  }),
];

const face = (key: string, label: string, symbol: string, a: string, b: string) =>
  output(
    key,
    label,
    symbol,
    2,
    recipe(a + ' ' + b, (d, t) => t.rectangle(d(a), d(b))),
  );

function pyramid(square: boolean): ShapeDefinition {
  const width = square ? 'l' : 'w';
  const baseArea = square ? recipe('l', (d, t) => squareArea.build(() => d('l'), t)) : rectangleArea;
  const full = baseArea.needs.join(' ') + ' h';
  const slant = (across: string, d: Access, t: Trees) => t.diagonal(d('h'), t.divide(d(across), 2));
  const triangleFace = (edge: string, across: string, d: Access, t: Trees) =>
    t.triangle(d(edge), slant(across, d, t));
  const sides = (d: Access, t: Trees) =>
    t.product(t.number(2), t.sum(triangleFace('l', width, d, t), triangleFace(width, 'l', d, t)));

  return {
    id: square ? 'square-pyramid' : 'rectangular-pyramid',
    name: square ? 'Right square pyramid' : 'Right rectangular pyramid',
    dimension: 3,
    fields: [
      field('l', square ? 'Base side' : 'Base length', '6'),
      ...(!square ? [field('w', 'Base width', '4')] : []),
      field('h', 'Perpendicular height', '4'),
    ],
    outputs: [
      surface(recipe(full, (d, t) => t.sum(baseArea.build(d, t), sides(d, t)))),
      volume(recipe(full, (d, t) => t.divide(t.product(baseArea.build(d, t), d('h')), 3))),
      lateral(recipe(full, sides)),
      base(baseArea),
      output(
        'slant-length',
        'Slant height to length edge',
        'h_l',
        1,
        recipe(width + ' h', (d, t) => slant(width, d, t)),
      ),
      output(
        'slant-width',
        'Slant height to width edge',
        'h_w',
        1,
        recipe('l h', (d, t) => slant('l', d, t)),
      ),
      output(
        'length-face',
        'Length-side face',
        'F_l',
        2,
        recipe(full, (d, t) => triangleFace('l', width, d, t)),
      ),
      output(
        'width-face',
        'Width-side face',
        'F_w',
        2,
        recipe(full, (d, t) => triangleFace(width, 'l', d, t)),
      ),
      output(
        'lateral-edge',
        'Lateral edge',
        'e_l',
        1,
        recipe(full, (d, t) => t.diagonal(d('h'), t.divide(t.diagonal(d('l'), d(width)), 2))),
      ),
    ],
    derivations: ['faces'],
  };
}

const definitions: ShapeDefinition[] = [
  {
    id: 'square',
    name: 'Square',
    dimension: 2,
    fields: [field('s', 'Side', '4')],
    outputs: [
      area(squareArea),
      perimeter(squarePerimeter),
      output(
        'diagonal',
        'Diagonal',
        'D',
        1,
        recipe('s', (d, t) => t.diagonal(d('s'), d('s'))),
      ),
    ],
  },
  {
    id: 'rectangle',
    name: 'Rectangle',
    dimension: 2,
    fields: [field('l', 'Length', '5'), field('w', 'Width', '3')],
    outputs: [
      area(rectangleArea),
      perimeter({
        ...recipe('l w', (d, t) => {
          const side = (key: string) => {
            const value = d(key);
            return value.kind === 'operation' && (value.op === '+' || value.op === '-')
              ? t.node('group', value)
              : value;
          };
          return t.sum(side('l'), side('w'), side('l'), side('w'));
        }),
        formal: (read, trees) =>
          trees.product(trees.number(2), trees.node('group', trees.sum(read('l'), read('w')))),
      }),
      output(
        'diagonal',
        'Diagonal',
        'D',
        1,
        recipe('l w', (d, t) => t.diagonal(d('l'), d('w'))),
      ),
    ],
  },
  {
    id: 'triangle',
    name: 'Triangle',
    dimension: 2,
    fields: triangleFields,
    outputs: [output('area', 'Area', 'K', 2, triangleArea), perimeter(trianglePerimeter)],
    derivations: ['triangle-pair'],
  },
  {
    id: 'parallelogram',
    name: 'Parallelogram',
    dimension: 2,
    fields: [
      field('b', 'Base', '5'),
      field('h', 'Perpendicular height', '3'),
      field('a', 'Adjacent side', '4'),
    ],
    outputs: [area(parallelArea), perimeter(doubledSides('a', 'b'))],
    constraints: [
      constraint('a h', 'Height cannot exceed the adjacent side.', (d, t) =>
        t.node('<=', d('h'), d('a')),
      ),
    ],
    derivations: ['parallelogram-cut'],
  },
  {
    id: 'trapezium',
    name: 'Trapezium',
    dimension: 2,
    fields: [
      field('a', 'Parallel base a', '8'),
      field('b', 'Parallel base b', '4'),
      field('h', 'Perpendicular height', '3'),
      field('c', 'Side c', '5'),
      field('d', 'Side d', '3'),
    ],
    outputs: [
      area(recipe('a b h', (d, t) => t.triangle(t.sum(d('a'), d('b')), d('h')))),
      perimeter(recipe('a b c d', (d, t) => t.sum(d('a'), d('b'), d('c'), d('d')))),
    ],
    constraints: [
      ...['c', 'd'].map((side) =>
        constraint(side + ' h', 'Height cannot exceed a nonparallel side.', (d, t) =>
          t.node('<=', d('h'), d(side)),
        ),
      ),
      constraint('a b c d h', 'The sides and height cannot close this trapezium.', (d, t) => {
        const baseDifference = t.power(t.difference(d('a'), d('b')), 2);
        const horizontal = (side: string) => t.difference(t.power(d(side), 2), t.power(d('h'), 2));
        return t.node(
          '=',
          t.power(t.difference(t.difference(baseDifference, horizontal('c')), horizontal('d')), 2),
          t.product(t.number(4), horizontal('c'), horizontal('d')),
        );
      }),
    ],
    derivations: ['trapezium-pair'],
  },
  {
    id: 'rhombus',
    name: 'Rhombus',
    dimension: 2,
    fields: [
      field('s', 'Side / base', '5'),
      field('h', 'Perpendicular height'),
      field('d_1', 'Diagonal 1', '8'),
      field('d_2', 'Diagonal 2', '6'),
    ],
    outputs: [
      area(
        recipe('s h', (d, t) => t.rectangle(d('s'), d('h'))),
        diagonalArea,
      ),
      perimeter(squarePerimeter),
    ],
    constraints: [
      ...['d_1', 'd_2'].map((diagonal) =>
        constraint('s ' + diagonal, 'A rhombus diagonal must be shorter than twice the side.', (d, t) =>
          t.node('<', d(diagonal), t.product(t.number(2), d('s'))),
        ),
      ),
      constraint('s h', 'Rhombus height cannot exceed its side.', (d, t) =>
        t.node('<=', d('h'), d('s')),
      ),
      constraint('s d_1 d_2', 'The diagonals do not match the rhombus side.', (d, t) =>
        t.node(
          '=',
          t.product(t.number(4), t.power(d('s'), 2)),
          t.sum(t.power(d('d_1'), 2), t.power(d('d_2'), 2)),
        ),
      ),
      constraint('s h d_1 d_2', 'The two rhombus area formulas disagree.', (d, t) =>
        t.node('=', t.product(t.number(2), d('s'), d('h')), t.product(d('d_1'), d('d_2'))),
      ),
    ],
  },
  {
    id: 'kite',
    name: 'Kite',
    dimension: 2,
    fields: [
      field('d_1', 'Symmetry diagonal', '8'),
      field('d_2', 'Cross diagonal', '6'),
      field('a', 'Side pair a', '5'),
      field('b', 'Side pair b', '5'),
    ],
    outputs: [area(diagonalArea), perimeter(doubledSides('a', 'b'))],
    constraints: [
      ...['a', 'b'].map((side) =>
        constraint(side + ' d_2', 'A side must reach across half the cross diagonal.', (d, t) =>
          t.node('>', d(side), t.divide(d('d_2'), 2)),
        ),
      ),
      constraint(
        'a b d_1 d_2',
        'The side pairs do not match the diagonals of this convex kite.',
        (d, t) => {
          const segment = (side: string) =>
            t.node('sqrt', t.difference(t.power(d(side), 2), t.power(t.divide(d('d_2'), 2), 2)));
          return t.node('=', d('d_1'), t.sum(segment('a'), segment('b')));
        },
      ),
    ],
  },
  {
    id: 'regular-polygon',
    name: 'Regular polygon',
    dimension: 2,
    fields: [field('n', 'Number of sides', '4', 0), field('s', 'Side', '4'), field('a', 'Apothem', '2')],
    outputs: [
      area(recipe('n s a', (d, t) => t.triangle(t.product(d('n'), d('s')), d('a')))),
      perimeter(recipe('n s', (d, t) => t.product(d('n'), d('s')))),
    ],
  },
  {
    id: 'composite',
    name: 'Composite region',
    dimension: 2,
    fields: [],
    outputs: [
      output('area', 'Area', 'A', 2),
      output('perimeter', 'External perimeter', 'P', 1),
      output('cutout-boundary', 'Enclosed cutout boundary', 'P_c', 1),
    ],
    derivations: ['decompose'],
  },
  {
    id: 'cube',
    name: 'Cube',
    dimension: 3,
    fields: [field('s', 'Side', '3')],
    outputs: [
      surface(recipe('s', (d, t) => t.product(t.number(6), squareArea.build(d, t)))),
      volume(recipe('s', (d, t) => t.power(d('s'), 3))),
      base(squareArea),
      output('face', 'Area of each face', 'F', 2, squareArea),
      lateral(recipe('s', (d, t) => t.product(t.number(4), squareArea.build(d, t)))),
    ],
    derivations: ['layers', 'faces'],
  },
  {
    id: 'cuboid',
    name: 'Cuboid',
    dimension: 3,
    fields: [
      field('l', 'Length', '5'),
      field('w', 'Width', '3'),
      field('h', 'Perpendicular height', '2'),
    ],
    outputs: [
      surface(
        recipe('l w h', (d, t) =>
          t.product(
            t.number(2),
            t.sum(rectangleArea.build(d, t), t.rectangle(d('l'), d('h')), t.rectangle(d('w'), d('h'))),
          ),
        ),
      ),
      volume(recipe('l w h', (d, t) => t.product(rectangleArea.build(d, t), d('h')))),
      base(rectangleArea),
      face('length-face', 'Length-side face (each)', 'F_l', 'l', 'h'),
      face('width-face', 'Width-side face (each)', 'F_w', 'w', 'h'),
      lateral(recipe('l w h', (d, t) => t.product(t.number(2), t.sum(d('l'), d('w')), d('h')))),
    ],
    derivations: ['layers', 'faces'],
  },
  {
    id: 'triangular-prism',
    name: 'Right triangular prism',
    dimension: 3,
    fields: [
      field('b', 'Base', '4'),
      field('h', 'Perpendicular height', '3'),
      field('a', 'Side a', '3'),
      field('c', 'Side c', '5'),
      field('l', 'Prism length', '6'),
    ],
    outputs: [
      surface(
        recipe('a b c h l', (d, t) =>
          t.sum(
            t.product(t.number(2), triangleArea.build(d, t)),
            t.rectangle(trianglePerimeter.build(d, t), d('l')),
          ),
        ),
      ),
      volume(recipe('b h l', (d, t) => t.product(triangleArea.build(d, t), d('l')))),
      base(triangleArea),
      output('base-perimeter', 'Base perimeter', 'P_b', 1, trianglePerimeter),
      lateral(recipe('a b c l', (d, t) => t.rectangle(trianglePerimeter.build(d, t), d('l')))),
      face('face-a', 'Face on side a', 'F_a', 'a', 'l'),
      face('face-b', 'Face on side b', 'F_b', 'b', 'l'),
      face('face-c', 'Face on side c', 'F_c', 'c', 'l'),
    ],
    constraints: triangularPrismConstraints,
    derivations: ['faces'],
  },
  pyramid(true),
  pyramid(false),
];

export const shapes: ReadonlyMap<ShapeId, ShapeDefinition> = new Map(
  definitions.map((shape) => [shape.id, shape]),
);
