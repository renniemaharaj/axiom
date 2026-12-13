import { legDiagram } from '../learning/illustrations';
import { prediction } from '../learning/prediction';
import { label, point, polygon, segment } from '../../engine/education/diagrams';
import {
  triangleAngles,
  triangleClassLabels,
  triangleClasses,
  triangleRelationships,
  triangleKeys,
  triangleSides,
  relationshipNames,
  type TriangleClass,
} from '../../engine/geometry/triangle-model';
import { triangleStatusLabels } from '../../engine/geometry/triangle-projection';
import { measurementRelationship } from '../../engine/geometry/triangle-summary';
import { format } from '../../engine/mathematics/expression';
import { formula, links, list, text } from './content';
import { applies, type ReferenceBlock, type ReferenceContext, type ReferenceDefinition } from './model';
import { rightTriangle, triangleClass } from './triangle-context';

type Classification = Exclude<TriangleClass, 'general'>;
const category = ['Geometry', 'Triangles'];

const properties = {
  equilateral: [
    'Three equal sides',
    'Three 60° angles',
    'Three reflection axes and rotational symmetry of order 3',
  ],
  isosceles: [
    'At least two equal sides',
    'Equal angles opposite equal sides',
    'The altitude from the apex bisects the apex angle and the opposite side',
  ],
  scalene: ['Three unequal sides', 'Three unequal angles', 'No reflection axes'],
  right: [
    'One 90° angle',
    'The hypotenuse is opposite the right angle',
    'The two remaining angles add to 90°',
  ],
  acute: ['Three angles below 90°', 'Each perpendicular height meets its base segment'],
  obtuse: [
    'One angle greater than 90°',
    'The other two angles are acute',
    'The heights to the sides adjacent to the obtuse angle meet extensions of those sides',
  ],
} satisfies Record<Classification, [string, ...string[]]>;

const classifications = triangleClasses.filter((key) => key !== 'general');
const idFor = (classification: Classification) => classification + '-triangle';

function classificationTable(): ReferenceBlock {
  return {
    kind: 'table',
    label: 'Triangle classifications',
    headings: ['Classification', 'Requirements'],
    rows: classifications.map((key) => [triangleClassLabels[key], properties[key][0]]),
  };
}

function currentTriangle({ parent }: ReferenceContext): ReferenceBlock[] {
  const geometry = parent?.geometry;
  const triangle = geometry?.triangle;
  if (!geometry || !triangle || !parent)
    return [
      text(
        'A side classification compares lengths. An angle classification compares angles. Read the requirements separately: the same triangle can satisfy more than one row.',
      ),
      classificationTable(),
      links('triangle-classification'),
    ];

  const { settings, inferred, status, conflicts, facts, classificationConflict } = triangle;
  const candidates = classifications.map((key) => ({ key, assessment: triangleClass(parent, key) }));
  const established = candidates.filter(({ assessment }) => assessment?.state === 'applies');
  const missing = [...triangleSides, ...triangleAngles].filter(
    (key) => facts.get(key)?.value === undefined,
  );
  const possible = candidates.filter(({ assessment }) => assessment?.state === 'possible');
  const activeRelationships = new Set(
    [...facts.values()].flatMap(({ relationship }) =>
      triangleRelationships.filter((key) => key === relationship),
    ),
  );
  const readings = triangleKeys.flatMap((key) => {
    const reading =
      geometry.dimensions.get(key) ?? geometry.outputs.find(({ definition }) => definition.key === key);
    if (!reading) return [];

    const settings = parent.item.kind === 'expression' ? (parent.item.geometryView ?? {}) : {};
    const { value, unit } = measurementRelationship(key, reading, geometry, settings);
    if (!value) return [];
    const source = reading.measurementState ?? 'derived';
    return [[geometry.state.symbols?.[key] ?? key, format(value) + (unit ? ' ' + unit : ''), source]];
  });

  return [
    text(triangleStatusLabels[status]),
    text(
      'Selected describes the constraint you asked for. Inferred describes what follows from the measurements. A possible classification still needs evidence; it is not a second measurement.',
    ),
    list('Classification and constraints', [
      'Selected · ' +
        triangleClassLabels[settings.classification] +
        (classificationConflict ? ' (conflicting)' : ''),
      'Inferred · ' +
        (inferred.length && !triangle.outputsBlocked
          ? inferred.map((key) => triangleClassLabels[key]).join(', ')
          : 'None established'),
      `Base ${geometry.state.symbols?.[settings.base] ?? settings.base} · Reference angle ${geometry.state.symbols?.[settings.reference] ?? settings.reference}`,
      ...(settings.classification === 'right'
        ? ['Right-angle constraint at ' + settings.rightAngle]
        : []),
      ...(settings.classification === 'isosceles' ? ['Isosceles apex at ' + settings.apex] : []),
      ...(settings.explore ? ['Exploring ' + relationshipNames[settings.explore]] : []),
      ...[...activeRelationships].map((key) => relationshipNames[key]),
      ...conflicts.map(({ key, reason }) => `${key} · ${reason}`),
    ]),
    ...established.map(({ key }) => list(triangleClassLabels[key], properties[key])),
    ...(readings.length
      ? [
          {
            kind: 'table' as const,
            label: 'Measurements',
            headings: ['Symbol', 'Value', 'Source'],
            rows: readings,
          },
        ]
      : []),
    ...(missing.length ? [text('Unknown measurements · ' + missing.join(', '))] : []),
    ...(possible.length
      ? [
          list(
            'Could also be',
            possible.map(
              ({ key }) => `${triangleClassLabels[key]} · Requires ${properties[key][0].toLowerCase()}`,
            ),
          ),
        ]
      : []),
    links(...established.map(({ key }) => idFor(key)), 'triangle-classification'),
  ];
}

function altitudeDiagram(classification: Classification): ReferenceBlock {
  const apexX = { equilateral: 100, isosceles: 100, scalene: 119, right: 55, acute: 119, obtuse: 27 }[
    classification
  ];
  const left = 55;
  const right = 145;
  const bottom = 102;
  const top = classification === 'equilateral' ? bottom - ((right - left) * Math.sqrt(3)) / 2 : 21;
  const elements = [
    polygon('triangle', 'accent', [point(left, bottom), point(right, bottom), point(apexX, top)]),
    segment('altitude', point(apexX, top), point(apexX, bottom)),
    label('height-label', 'h', apexX + 11, (top + bottom) / 2),
    label('base-label', 'b', 100, 119),
  ];

  if (apexX < left) elements.push(segment('base-extension', point(apexX, bottom), point(left, bottom)));
  if (classification === 'equilateral') {
    elements.push(
      segment('second-axis', point(left, bottom), point((right + apexX) / 2, (top + bottom) / 2)),
      segment('third-axis', point(right, bottom), point((left + apexX) / 2, (top + bottom) / 2)),
    );
  }
  return {
    kind: 'diagram',
    label: `Example ${triangleClassLabels[classification].toLowerCase()} triangle with its perpendicular height`,
    scene: { width: 180, height: 124, elements },
  };
}

const area = [
  formula('K=bh/2', 'Base b and perpendicular height h'),
  formula('K=ab sin(C)/2', 'Two sides and their included angle'),
];
const cosine = formula('c^2=a^2+b^2-2ab cos(C)', 'Law of cosines');

function classContent(classification: Classification, context: ReferenceContext): ReferenceBlock[] {
  const rules = list('Properties', properties[classification]);
  const diagram = altitudeDiagram(classification);
  const general = links('triangle-classification');

  if (classification === 'equilateral') {
    return [
      rules,
      diagram,
      text(
        'Follow the height down to the base. The two halves match when folded along that line. Each half is a right triangle with hypotenuse s and shorter horizontal leg s/2.',
      ),
      formula('h=s sqrt(3)/2', 'Height for side s'),
      formula('K=s^2 sqrt(3)/4', 'Area'),
      general,
    ];
  }
  if (classification === 'isosceles') {
    return [
      rules,
      diagram,
      text(
        'Choose the base between the ends of the two equal sides. The perpendicular height from the apex bisects that base: the horizontal leg in either half is b/2, not b.',
      ),
      formula('h=sqrt(s^2-(b/2)^2)', 'Height for equal sides s and base b'),
      ...area.slice(0, 1),
      general,
    ];
  }
  if (classification === 'right') {
    const right = rightTriangle(context.parent);
    const settings = context.parent?.geometry?.triangle?.settings;
    const reference = settings?.reference ?? 'A';
    const symbols = context.parent?.geometry?.state.symbols ?? {};
    const sides =
      right && reference !== right.angle
        ? [
            reference.toLowerCase(),
            [right.first, right.second].find((key) => key !== reference.toLowerCase()),
            right.hypotenuse,
          ]
        : undefined;
    return [
      rules,
      legDiagram(1),
      text(
        'In this example the side opposite the square corner is the hypotenuse. Its length is five. Look across from θ for the opposite leg of three. The leg of four meets θ and is the adjacent leg.',
      ),
      ...(sides
        ? [
            text(
              `For reference angle ${symbols[reference] ?? reference}, the opposite, adjacent and hypotenuse sides are ${sides.flatMap((side) => (side === undefined ? [] : [symbols[side] ?? side])).join(', ')}.`,
            ),
          ]
        : []),
      ...(right && reference === right.angle
        ? [text('Select an acute reference angle to identify its opposite and adjacent legs.')]
        : []),
      formula('sin(θ)=o/h', 'Opposite leg o over hypotenuse h'),
      formula('cos(θ)=d/h', 'Adjacent leg d over hypotenuse h'),
      formula('tan(θ)=o/d'),
      formula('θ=arcsin(o/h)'),
      formula('θ=arccos(d/h)'),
      formula('θ=arctan(o/d)'),
      links('pythagoras', 'pythagoras-proof', 'pythagoras-rearrangements', 'triangle-classification'),
    ];
  }
  return [
    rules,
    diagram,
    text(
      classification === 'obtuse'
        ? 'Extend the base in a straight line until you reach the foot of the perpendicular. The height can lie outside the triangle; the base length does not include the extension.'
        : 'Use the bottom edge as the base. The height measures straight across to its line at a right angle, not along a sloping side.',
    ),
    ...area,
    cosine,
    formula('A+B+C=180°'),
    general,
  ];
}

export const triangleReferences: ReferenceDefinition[] = [
  {
    id: 'current-triangle',
    category,
    standalonePresentation: 'canvas',
    example: 'triangle',
    title: 'Triangle properties',
    description: 'Inspect the triangle’s classifications, measurements and constraints.',
    defaultHelp: true,
    applicability: (parent) => (parent.geometry?.triangle ? applies : undefined),
    duringPlayback: (parent) =>
      !!parent.geometry?.triangle && parent.referencePlayback?.rule?.startsWith('geometry-') === true,
    content: currentTriangle,
  },
  {
    id: 'triangle-classification',
    category,
    standalonePresentation: 'canvas',
    example: 'triangle',
    title: 'Triangle classifications',
    related: classifications.map(idFor),
    demonstration: () => [
      text(
        'The sample has sides 3, 4 and 5. The side lengths are all different, so the triangle is scalene. Since 3² + 4² = 5², it is also right. Open Triangle properties to compare the classifications as you edit its dimensions.',
      ),
    ],
    description: 'Classify a triangle by both its side relationships and its angles.',
    applicability: (parent) => (parent.geometry?.triangle ? applies : undefined),
    content: () => [
      text(
        'A triangle can have several classifications. A right triangle with two equal legs is also isosceles. An equilateral triangle is also acute and isosceles.',
      ),
      altitudeDiagram('equilateral'),
      text(
        'Use two questions on this example. Are all three sides equal? Are all angles below a right angle? A yes to one question does not exclude a yes to the other.',
      ),
      classificationTable(),
      links(...classifications.map(idFor)),
    ],
  },
  ...classifications.map((classification): ReferenceDefinition => ({
    id: idFor(classification),
    standalonePresentation: 'canvas',
    example: 'triangle',
    exampleSides: (
      {
        equilateral: [4, 4, 4],
        isosceles: [4, 4, 5],
        scalene: [3, 4, 5],
        right: [3, 4, 5],
        acute: [4, 4, 5],
        obtuse: [3, 4, 6],
      } as const
    )[classification],
    category: classification === 'right' ? [...category, 'Trigonometry'] : category,
    title: triangleClassLabels[classification] + ' triangles',
    description:
      'Requirements, properties and relationships for ' +
      triangleClassLabels[classification].toLowerCase() +
      ' triangles.',
    defaultHelp: true,
    applicability: (parent) => triangleClass(parent, classification),
    ...(classification === 'right' && {
      exploration: prediction(
        'Scale factor',
        1,
        1,
        5,
        'Scale all three lengths of a three-four-five triangle. Before revealing the new measurements, predict whether the marked angle must change. The drawing is fitted to the same frame; compare the length labels.',
        (k) => [legDiagram(k), formula(`${3 * k}/${4 * k}=3/4`, 'Same opposite-to-adjacent ratio')],
      ),
    }),
    content: (context) => classContent(classification, context),
  })),
];
