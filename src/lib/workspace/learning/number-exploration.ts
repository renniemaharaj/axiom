import { arrayScene } from '../../engine/education/diagrams';
import { spatialScene } from '../../engine/spatial/spatial';
import { parse } from '../../engine/mathematics/expression';
import { classifyInteger } from '../../engine/education/number-classification';
import { cubeScene, pairingScene, triangularScene } from '../../engine/education/classification-scenes';
import { numberLineScene, numberLineState } from '../../engine/spatial/number-line';
import type { Scene } from '../../engine/scene/model';
import { formula, text } from '../references/content';
import { numericOption, type ReferenceBlock, type ReferenceContext } from '../references/model';

const diagram = (scene: Scene, label: string): ReferenceBlock => ({ kind: 'diagram', scene, label });
type Example = (value: number) => ReferenceBlock[];

export function vary(
  label: string,
  initial: number,
  min: number,
  max: number,
  prompt: string,
  example: Example,
) {
  const field = { key: 'value', label, value: initial, min, max };
  return ({ options }: ReferenceContext): ReferenceBlock[] => [
    text(prompt),
    { kind: 'numbers', fields: [field] },
    ...example(Math.round(numericOption(options, field))),
  ];
}

export const pairs: Example = (n) => {
  const count = Math.abs(n);
  const groups = Math.floor(count / 2);
  const odd = count % 2 !== 0;
  return [
    ...(count ? [diagram(pairingScene(n), `${count} objects grouped in pairs`)] : []),
    text(
      `${count} objects make ${groups} complete ${groups === 1 ? 'pair' : 'pairs'}${odd ? ' with one left over' : ' with none left over'}. ${n} is ${odd ? 'odd' : 'even'}.`,
    ),
  ];
};

export const factors: Example = (n) => {
  const { pairs } = classifyInteger(n);
  const pair = pairs.at(-1);
  if (!pair) return [text('Every nonzero integer divides zero.')];
  return [
    diagram(arrayScene(...pair), `${pair[0]} ${pair[0] === 1 ? 'row' : 'rows'} of ${pair[1]}`),
    formula(`${pair[0]}*${pair[1]}=${n}`, 'Rows × columns'),
    text(`Positive factor pairs: ${pairs.map(([a, b]) => `${a} × ${b}`).join(', ')}.`),
  ];
};

export const signed: Example = (n) => [
  diagram(
    numberLineScene(numberLineState({ position: n, discrete: 1 })),
    `Position ${n} on the number line`,
  ),
  text(
    n < 0
      ? `${n} is an integer. Negative numbers are not natural numbers.`
      : `${n} belongs to both sets: every natural number is an integer.`,
  ),
];

export const powers: Example = (side) => [
  diagram(arrayScene(side, side), `Square with ${side} cells on each side`),
  formula(`${side}^2=${side ** 2}`, 'One layer'),
  diagram(cubeScene(side), `Cube built from ${side} square layers`),
  formula(`${side}^3=${side ** 3}`, `${side} ${side === 1 ? 'layer' : 'layers'}`),
];

export const triangle: Example = (rows) => [
  diagram(triangularScene(rows), `${rows} triangular rows of dots`),
  formula(
    `${Array.from({ length: rows }, (_, i) => i + 1).join('+')}=${(rows * (rows + 1)) / 2}`,
    'Dots in all',
  ),
];

export const divisibility: Example = (n) => {
  const digits = [...String(Math.abs(n))].map(Number);
  const sum = digits.reduce((a, b) => a + b, 0);
  return [
    formula(`${digits.join('+')}=${sum}`, 'Digit sum'),
    text(
      sum % 9 === 0
        ? `The digit sum is a multiple of 9, so ${n} is divisible by both 9 and 3.`
        : sum % 3 === 0
          ? `The digit sum is a multiple of 3, but not 9. The same is true of ${n}.`
          : `The digit sum is not a multiple of 3, so neither 3 nor 9 divides ${n}.`,
    ),
  ];
};

export const rectangle: Example = (width) => [
  diagram(arrayScene(3, width), `Rectangle with 3 rows of ${width} unit squares`),
  formula(`${width}*3=${width * 3}`, 'Area · square units'),
  formula(`2*(${width}+3)=${2 * (width + 3)}`, 'Perimeter · units'),
];

export const linearGraph: Example = (x) => [
  diagram(
    spatialScene(
      { kind: 'graph', parameters: { xMin: -4, xMax: 4, yMin: -8, yMax: 10, marker: x } },
      parse('2x+1'),
    ),
    `Graph of y = 2x + 1 with the point (${x}, ${2 * x + 1})`,
  ),
  formula(`2*(${x})+1=${2 * x + 1}`, 'Output at x = ' + x),
];
