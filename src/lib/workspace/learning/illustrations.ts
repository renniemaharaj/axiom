import { arrayScene, label, point, polygon, rectangle, segment } from '../../engine/education/diagrams';
import { parse } from '../../engine/mathematics/expression';
import type { Scene, Primitive } from '../../engine/scene/model';
import { numberLineScene, numberLineState } from '../../engine/spatial/number-line';
import { spatialScene } from '../../engine/spatial/spatial';
import type { Illustration } from '../references/model';

type Diagram = Extract<Illustration, { kind: 'diagram' }>;
export const picture = (label: string, scene: Scene): Diagram => ({
  kind: 'diagram',
  label,
  scene,
});
export const table = (label: string, headings: string[], rows: string[][]): Illustration => ({
  kind: 'table',
  label,
  headings,
  rows,
});
export const bar = (n: number, d: number): Diagram =>
  picture(
    `${n} of ${d} equal parts shaded`,
    spatialScene({ kind: 'fraction-bar', parameters: { parts: d } }, parse(`${n}/${d}`)),
  );
export const line = (position: number, comparison?: number): Diagram =>
  picture(
    `Number line marking ${position}${comparison === undefined ? '' : ` and ${comparison}`}`,
    numberLineScene(
      numberLineState({ discrete: 1, position, ...(comparison !== undefined && { comparison }) }),
    ),
  );
export const grid = (rows: number, columns: number): Diagram =>
  picture(`${rows} rows of ${columns} unit squares`, arrayScene(rows, columns));

/** All strips occupy the same length. Width, not the number of labels, measures a share. */
export function strip(widths: number[], labels: string[], description: string): Illustration {
  const total = widths.reduce((a, b) => a + b, 0);
  let x = 4;
  const elements: Primitive[] = [];
  widths.forEach((w, i) => {
    const width = (240 * w) / total;
    elements.push(
      rectangle(`part-${i}`, i % 2 ? 'reference-b' : 'region', x, 5, width, 35),
      label(`name-${i}`, labels[i] ?? '', x + width / 2, 29, 13),
    );
    x += width;
  });
  return picture(description, { width: 248, height: 45, elements });
}
export function hundredGrid(shaded: number): Diagram {
  const scene = arrayScene(10, 10);
  scene.elements.forEach((e, i) => {
    e.tone = i < shaded ? 'reference-b' : 'grid';
  });
  return picture(`${shaded} shaded cells in a ten by ten square`, scene);
}
export function legDiagram(scale: number, atTop = false): Diagram {
  const a = point(24, 110),
    b = point(168, 110),
    c = point(24, 2);
  return picture(
    `Right triangle with horizontal leg ${4 * scale}, vertical leg ${3 * scale}, hypotenuse ${5 * scale}; marked angle at the ${atTop ? 'top' : 'rightmost vertex'}`,
    {
      width: 196,
      height: 136,
      elements: [
        polygon('triangle', 'region', [a, b, c, a]),
        segment('corner-a', point(34, 110), point(34, 100), 'axis'),
        segment('corner-b', point(34, 100), point(24, 100), 'axis'),
        label('base', String(4 * scale), 96, 128),
        label('rise', String(3 * scale), 12, 62),
        label('slope', String(5 * scale), 108, 56),
        label('angle', 'θ', atTop ? 34 : 138, atTop ? 29 : 106),
      ],
    },
  );
}

export function splitGrid(rows: number, first: number, second: number): Diagram {
  const scene = arrayScene(rows, first + second);
  scene.elements.forEach((cell, i) => {
    if (i % (first + second) >= first) cell.tone = 'reference-b';
  });
  return picture(`${rows} rows, each split into ${first} and ${second} columns`, scene);
}

/** Each outlined row is a whole of the same size, even the partly filled final row. */
export function unitRows(units: number, denominator: number): Diagram {
  const rows = Math.max(1, Math.ceil(units / denominator));
  const elements: Primitive[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < denominator; c++) {
      const i = r * denominator + c;
      elements.push(
        rectangle(
          `cell-${i}`,
          i < units ? 'reference-b' : 'grid',
          4 + (c * 180) / denominator,
          4 + r * 36,
          180 / denominator,
          26,
        ),
      );
    }
    elements.push(label(`whole-${r}`, '1 whole', 218, 22 + r * 36, 13));
  }
  return picture(
    `${rows} whole strips, each in ${denominator} equal parts; ${units} parts shaded in all`,
    { width: 254, height: 36 * rows, elements },
  );
}

/** The outer labels are values; the box is an instruction, not a factor. */
export function machine(input: number, rule: string, output: number): Diagram {
  const elements: Primitive[] = [
    label('input', String(input), 23, 44),
    segment('in', point(40, 39), point(80, 39), 'axis'),
    polygon('in-tip', 'axis', [point(80, 39), point(73, 35), point(73, 43)]),
    rectangle('machine', 'region', 82, 21, 84, 35),
    label('rule', rule, 124, 44, 14),
    segment('out', point(167, 39), point(207, 39), 'axis'),
    polygon('out-tip', 'axis', [point(207, 39), point(200, 35), point(200, 43)]),
    label('output', String(output), 228, 44),
    label('from', 'Input', 23, 15, 12),
    label('through', 'Rule', 124, 15, 12),
    label('to', 'Output', 228, 15, 12),
  ];
  return picture(`Input ${input}, rule: ${rule}, output ${output}`, {
    width: 254,
    height: 63,
    elements,
  });
}
