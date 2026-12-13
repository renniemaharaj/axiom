import { binaryOperands, walk, type Expr } from '../../engine/mathematics/expression';
import type { VisualItem } from '../project';
import { arrayScene } from '../../engine/education/diagrams';
import { formula, text } from './content';
import {
  applies,
  numericOption,
  type NumberField,
  type ReferenceBlock,
  type ReferenceDefinition,
} from './model';

const ranges: [NumberField, NumberField, NumberField, NumberField] = [
  { key: 'rowStart', label: 'First row', value: 1, min: 0, max: 24 },
  { key: 'rowEnd', label: 'Last row', value: 10, min: 0, max: 24 },
  { key: 'columnStart', label: 'First column', value: 1, min: 0, max: 24 },
  { key: 'columnEnd', label: 'Last column', value: 10, min: 0, max: 24 },
];

function multiplication(parent: VisualItem): Expr | undefined {
  if (parent.geometry) return;
  return (
    parent.referencePlayback?.expression
      ? [parent.referencePlayback.expression]
      : (parent.signal?.trees.map(({ expression }) => expression) ?? [])
  )
    .flatMap(walk)
    .find((node) => node.kind === 'operation' && (node.op === '·' || node.op === '*'));
}

function factors(parent: VisualItem | undefined) {
  const product = parent && multiplication(parent);
  if (product?.kind !== 'operation') return;

  const [first, second] = binaryOperands(product);
  const row = first.kind === 'number' ? Number(first.value) : NaN;
  const column = second.kind === 'number' ? Number(second.value) : NaN;
  if ([row, column].every((value) => Number.isInteger(value) && value >= 0 && value <= 24)) {
    return { row, column };
  }
  return undefined;
}

export const multiplicationReference: ReferenceDefinition = {
  standalonePresentation: 'document',
  id: 'multiplication-chart',
  category: ['Arithmetic', 'Tables'],
  title: 'Multiplication chart',
  description: 'Explore products by selecting a row and column.',
  standaloneWidth: 445,
  defaultHelp: true,
  applicability: (parent) => (multiplication(parent) ? applies : undefined),
  duringPlayback: (parent) => !!multiplication(parent),
  content({ options, parent }) {
    const bound = (field: NumberField) => Math.round(numericOption(options, field));
    const values = (first: number, last: number) =>
      Array.from({ length: Math.abs(last - first) + 1 }, (_, index) => {
        const key = first + index * (first > last ? -1 : 1);
        return { key, label: String(key) };
      });

    const rows = values(bound(ranges[0]), bound(ranges[1]));
    const columns = values(bound(ranges[2]), bound(ranges[3]));
    const selection =
      typeof options.row === 'number' && typeof options.column === 'number'
        ? { row: options.row, column: options.column }
        : factors(parent);
    const blocks: ReferenceBlock[] = [
      { kind: 'numbers', fields: ranges, squarePresets: [5, 10, 12] },
      {
        kind: 'interactive-table',
        model: {
          label: 'Multiplication products',
          corner: '×',
          rows,
          columns,
          selection,
          cell: (row, column) => ({
            text: String(row * column),
            label: `${row} times ${column} equals ${row * column}`,
          }),
        },
      },
    ];

    if (
      selection &&
      rows.some(({ key }) => key === selection.row) &&
      columns.some(({ key }) => key === selection.column)
    ) {
      const { row, column } = selection;
      blocks.push(formula(`${row}×${column}=${row * column}`, 'Selected product'));
      if (options.array === true) {
        blocks.push(
          row && column
            ? {
                kind: 'diagram',
                label: `${row} rows of ${column} squares`,
                scene: arrayScene(row, column),
              }
            : text('A zero factor makes the array empty.'),
        );
        if (row && column)
          blocks.push(
            text(
              `Trace a row of ${column} squares, then count ${row} such rows. Turn the rectangle a quarter turn: the row and column counts exchange places, but no square is gained or lost.`,
            ),
          );
      }
    } else blocks.push(text('Select a cell to see its product.'));

    blocks.push({ kind: 'toggle', key: 'array', label: 'Show rectangular array' });
    return blocks;
  },
};
