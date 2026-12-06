import type { Point } from '../scene/model';

export type MathGlyph = 'left' | 'right' | 'normalize';

function chevron(x: number, direction: -1 | 1): Point[] {
  return [
    { x, y: 6 },
    { x: x + 4 * direction, y: 12 },
    { x, y: 18 },
  ];
}

const marker = (x: number): Point[][] => [
  [
    { x, y: 9 },
    { x: x + 4, y: 15 },
  ],
  [
    { x: x + 4, y: 9 },
    { x, y: 15 },
  ],
];

export const mathGlyphs: Record<MathGlyph, Point[][]> = {
  left: [chevron(6, -1), chevron(12, -1), ...marker(17)],
  right: [...marker(3), chevron(12, 1), chevron(18, 1)],
  normalize: [chevron(5.5, -1), chevron(10, -1), chevron(14, 1), chevron(18.5, 1)],
};

function draw(parts: Point[][]): string {
  return parts
    .map((part) => part.map(({ x, y }, index) => (index ? 'L' : 'M') + x + ',' + y).join(' '))
    .join(' ');
}

export function glyphPath(glyph: MathGlyph): string {
  return draw(mathGlyphs[glyph]);
}

export function shiftMarkPath(direction: 'left' | 'right'): string {
  const parts = direction === 'left' ? mathGlyphs.left.slice(0, 2) : mathGlyphs.right.slice(2);
  const offset = direction === 'left' ? 1 : 11;
  return draw(parts.map((part) => part.map(({ x, y }) => ({ x: x - offset, y }))));
}
