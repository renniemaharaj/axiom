import { point, polygon } from './diagrams';
import type { Primitive, Scene } from '../scene/model';

export function pairingScene(value: number): Scene {
  const count = Math.abs(value);
  const elements: Primitive[] = Array.from({ length: count }, (_, index) => ({
    kind: 'circle',
    id: 'object-' + index,
    x: 13 + (Math.floor(index / 2) % 6) * 36 + (index % 2) * 12,
    y: 16 + Math.floor(index / 12) * 26,
    radius: 4,
    tone: index === count - 1 && count % 2 === 1 ? 'negative' : 'accent',
  }));

  for (let index = 0; index + 1 < count; index += 2) {
    const x = 6 + (Math.floor(index / 2) % 6) * 36;
    const y = 7 + Math.floor(index / 12) * 26;
    elements.unshift({
      kind: 'rect',
      id: 'pair-' + index,
      x,
      y,
      width: 26,
      height: 18,
      radius: 4,
      tone: 'region',
    });
  }

  return {
    width: Math.min(6, Math.ceil(count / 2)) * 36,
    height: Math.max(30, Math.ceil(count / 12) * 26 + 6),
    elements,
  };
}

export function triangularScene(rows: number): Scene {
  const elements: Primitive[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column <= row; column++) {
      elements.push({
        kind: 'circle',
        id: row + '-' + column,
        x: 112 + (column - row / 2) * 14,
        y: 10 + row * 13,
        radius: 4,
        tone: row % 2 === 0 ? 'accent' : 'guide',
      });
    }
  }
  return { width: 224, height: rows * 13 + 8, elements };
}

export function cubeScene(side: number): Scene {
  const size = Math.min(16, 74 / (side || 1));
  const elements: Primitive[] = [];
  const face = (
    id: string,
    x: number,
    y: number,
    ux: number,
    uy: number,
    vx: number,
    vy: number,
    tone: Primitive['tone'],
  ) =>
    polygon(id, tone, [
      point(x, y),
      point(x + ux, y + uy),
      point(x + ux + vx, y + uy + vy),
      point(x + vx, y + vy),
      point(x, y),
    ]);
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      const id = row + '-' + column;
      const offset = column * size;
      const depth = row * size * 0.52;
      const step = row * size;
      elements.push(
        face(
          'top-' + id,
          12 + offset + depth,
          62 - depth,
          size - 0.7,
          0,
          size * 0.48,
          -size * 0.48,
          'region',
        ),
        face('front-' + id, 12 + offset, 62 + step, size - 0.7, 0, 0, size - 0.7, 'reference-b'),
        face(
          'right-' + id,
          12 + side * size + depth,
          62 + offset - depth,
          size * 0.48,
          -size * 0.48,
          0,
          size - 0.7,
          'reference-a',
        ),
      );
    }
  }
  return { width: 150, height: 146, elements };
}
