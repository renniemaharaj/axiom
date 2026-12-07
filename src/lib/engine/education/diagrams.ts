import type { Point, Primitive, Scene, Tone } from '../scene/model';

export const point = (x: number, y: number): Point => ({ x, y });

export function polygon(id: string, tone: Tone, points: Point[], filled = true): Primitive {
  return { id, kind: 'path', tone, points, filled };
}

export function label(id: string, text: string, x: number, y: number, size = 15): Primitive {
  return { id, kind: 'text', tone: 'ink', text, size, x, y, anchor: 'middle', italic: true };
}

export function segment(id: string, start: Point, end: Point, tone: Tone = 'guide'): Primitive {
  return { id, kind: 'line', tone, ...start, x2: end.x, y2: end.y, dashed: tone === 'guide' };
}

export function rectangle(
  id: string,
  tone: Tone,
  x: number,
  y: number,
  width: number,
  height: number,
): Primitive {
  return { kind: 'rect', id, tone, x, y, width, height, strokeTone: 'accent' };
}

export function arrayScene(rows: number, columns: number): Scene {
  const size = Math.min(23, 224 / columns, 140 / rows);
  return {
    width: columns * size + 4,
    height: rows * size + 4,
    elements: Array.from({ length: rows * columns }, (_, index) =>
      rectangle(
        'cell-' + index,
        'region',
        2 + (index % columns) * size,
        2 + Math.floor(index / columns) * size,
        size,
        size,
      ),
    ),
  };
}
