import { picture } from '../learning/illustrations';
import { prediction } from '../learning/prediction';
import { advancedProofNote } from '../learning/proofs';
import { rearrangementScene, squareAreaScene, squareTones } from '../../engine/education/pythagoras';
import { decimal, formula, links, list, text } from './content';
import {
  numericOption,
  type NumberField,
  type ReferenceBlock,
  type ReferenceContext,
  type ReferenceOptions,
  type ReferenceDefinition,
} from './model';
import { rightTriangle, triangleClass } from './triangle-context';

const legs: [NumberField, NumberField] = [
  { key: 'a', label: 'Perpendicular side a', value: 3, min: 0.1, max: 100, step: 0.1 },
  { key: 'b', label: 'Perpendicular side b', value: 4, min: 0.1, max: 100, step: 0.1 },
];

function lengths(context: ReferenceContext) {
  const right = rightTriangle(context.parent);
  const savedLeg = (field: NumberField) =>
    numericOption(context.options, { ...field, max: Number.MAX_VALUE, min: Number.MIN_VALUE });
  const { a, b } = right?.lengths ?? { a: savedLeg(legs[0]), b: savedLeg(legs[1]) };
  return { a, b, c: Math.hypot(a, b), right };
}

const steps = [
  'Two square regions remain after placing four identical triangles. Their combined area is a² + b².',
  'Slide the lower-left triangle upward. Its side lengths and area stay fixed.',
  'Slide the lower-right triangle to the right. The outer square and total triangle area stay fixed.',
  'Slide the last triangle diagonally. The four hypotenuses bound a square because adjacent acute angles are complementary. The remaining area is c².',
];

function sizeControls(context: ReferenceContext) {
  const { a, b, right } = lengths(context);
  if (right?.lengths) {
    const symbols = context.parent?.geometry?.state.symbols ?? {};
    return [
      text(
        `Here a is ${symbols[right.first] ?? right.first}, b is ${symbols[right.second] ?? right.second}, and c is ${symbols[right.hypotenuse] ?? right.hypotenuse}.`,
      ),
    ];
  }
  if (context.parent)
    return [
      text('The demonstration uses example legs of 3 and 4 until both perpendicular sides are known.'),
    ];

  return [
    {
      kind: 'numbers' as const,
      fields: legs.map((field, index) => {
        const value = index === 0 ? a : b;
        return { ...field, value, min: Math.min(value, field.min), max: Math.max(value, field.max) };
      }),
    },
  ];
}

function independentOptions(context: ReferenceContext): ReferenceOptions {
  const { a, b } = lengths(context);
  return { ...context.options, a, b };
}

export const pythagoreanReferences: ReferenceDefinition[] = [
  {
    id: 'pythagoras',
    category: ['Geometry', 'Triangles', 'Theorems'],
    standalonePresentation: 'canvas',
    example: 'triangle',
    title: 'Pythagorean theorem',
    description: 'Compare the squares on the three sides of a right triangle.',
    defaultHelp: true,
    applicability: (parent) => triangleClass(parent, 'right'),
    duringPlayback: (parent) =>
      parent.geometry?.triangle?.settings.explore === 'pythagoras' ||
      parent.geometryTransition?.to.triangle?.settings.explore === 'pythagoras',
    independentOptions,
    demonstration: () => [
      picture('Squares on the sides of a three-four-five triangle', squareAreaScene(3, 4)),
      text(
        'First measure areas: nine and sixteen square units cover twenty-five square units. Then take the nonnegative square root to find the length, five units.',
      ),
      formula('sqrt(3^2+4^2)=5'),
    ],
    exploration: prediction(
      'Scale of both legs',
      1,
      1,
      4,
      'Double both legs of the example. Do the three square areas double too? Predict before revealing the measurements.',
      (k) => [
        picture('Similar right triangle and its external squares', squareAreaScene(3 * k, 4 * k)),
        formula(`(${3 * k})^2+(${4 * k})^2=${25 * k * k}`, 'Combined area in square units'),
        text(`All lengths scale by ${k}; every area scales by ${k * k}.`),
      ],
    ),
    content(context: ReferenceContext): ReferenceBlock[] {
      const { a, b, c } = lengths(context);
      return [
        ...sizeControls(context),
        formula('c^2=a^2+b^2'),
        {
          kind: 'diagram',
          label: 'External squares on the two perpendicular sides and the hypotenuse',
          scene: squareAreaScene(a, b),
        },
        ...(Number.isFinite(c * c)
          ? [
              formula(`(${decimal(a)})^2+(${decimal(b)})^2`, 'Combined smaller squares'),
              formula(decimal(c * c), 'Equals the hypotenuse square area (rounded)'),
              {
                kind: 'table' as const,
                label: 'Square areas',
                headings: ['Side', 'Length', 'Area'],
                rowTones: squareTones,
                rows: [
                  ['a', a, a * a],
                  ['b', b, b * b],
                  ['c', c, c * c],
                ].map(([side, length, area]) => [
                  String(side),
                  String(Number(Number(length).toPrecision(6))),
                  String(Number(Number(area).toPrecision(6))),
                ]),
              },
            ]
          : []),
        list('Requirements', ['The sides a and b meet at a right angle. The side c lies opposite it.']),
        links('pythagoras-proof', 'right-triangle'),
      ];
    },
  },
  {
    id: 'pythagoras-proof',
    category: ['Geometry', 'Triangles', 'Theorems'],
    standalonePresentation: 'canvas',
    example: 'triangle',
    title: 'Geometric proof of Pythagoras',
    description: 'Slide four congruent triangles to compare the uncovered areas.',
    defaultHelp: true,
    applicability: (parent) => triangleClass(parent, 'right'),
    duringPlayback: (parent) =>
      parent.geometry?.triangle?.settings.explore === 'pythagoras' ||
      parent.geometryTransition?.to.triangle?.settings.explore === 'pythagoras',
    independentOptions,
    content(context: ReferenceContext): ReferenceBlock[] {
      const { a, b } = lengths(context);
      return [
        text(advancedProofNote),
        ...sizeControls(context),
        {
          kind: 'sequence',
          label: 'Rearrange four congruent right triangles',
          steps,
          frame: (progress) => rearrangementScene(a, b, progress),
          progress:
            context.parent?.geometryTransition?.to.triangle?.settings.explore === 'pythagoras'
              ? context.parent.geometryTransition.progress * 3
              : undefined,
        },
        formula('(a+b)^2', 'Outer square area'),
        formula('4(ab/2)=2ab', 'Area of the four triangles'),
        text(
          'In each arrangement, start with the same outer square and remove the same four triangles. Sliding them changes the shape of the uncovered region but not its area. Read the subtraction below as that removal.',
        ),
        formula('c^2=(a+b)^2-2ab'),
        formula('c^2=a^2+2ab+b^2-2ab'),
        formula('c^2=a^2+b^2'),
      ];
    },
  },
  {
    id: 'pythagoras-rearrangements',
    category: ['Geometry', 'Triangles', 'Theorems'],
    standalonePresentation: 'canvas',
    example: 'triangle',
    title: 'Using Pythagoras',
    description:
      'Solve for any side of a right triangle and use the converse to identify a right angle.',
    applicability: (parent) => triangleClass(parent, 'right'),
    defaultHelp: true,
    content: () => [
      text(
        'Use the positive square root for a length. For either leg, subtract the other leg’s square from the hypotenuse square.',
      ),
      formula('c=sqrt(a^2+b^2)'),
      picture(
        'Squares of areas nine, sixteen and twenty-five on the sides of a right triangle',
        squareAreaScene(3, 4),
      ),
      formula('sqrt(5^2-4^2)=3', 'Recover one leg: subtract areas before taking the square root'),
      formula('a=sqrt(c^2-b^2)'),
      formula('b=sqrt(c^2-a^2)'),
      list('Related relationships', [
        'Converse of Pythagoras. If the side lengths of a triangle satisfy this equality with c the longest side, the angle opposite c is right.',
        'Pythagorean triples. The integers 3, 4, 5 and 5, 12, 13 satisfy the equality.',
        'Coordinate distance. Horizontal and vertical displacements are the perpendicular legs.',
      ]),
      links('pythagoras', 'pythagoras-proof', 'right-triangle'),
    ],
  },
];
