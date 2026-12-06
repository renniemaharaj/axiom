import type { Point, Primitive } from '../scene/model';
import { shiftPoint } from './dimension-annotations';

export function angleAnnotation(
  features: string[],
  vertex: Point,
  left: Point,
  right: Point,
  options: { rightAngle: boolean; square: boolean; emphasized: boolean; radius?: number },
): {
  arc: Extract<Primitive, { kind: 'path' }>;
  vertexLabel: Point;
  positions: Point[];
  anchor: Point;
  square: boolean;
} {
  const start = Math.atan2(left.y - vertex.y, left.x - vertex.x);
  const end = Math.atan2(right.y - vertex.y, right.x - vertex.x);
  const span = ((end - start + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
  const middle = start + span / 2;
  const at = (radians: number, radius: number) =>
    shiftPoint(vertex, { x: Math.cos(radians), y: Math.sin(radians) }, radius);
  const radius = Math.min(
    options.radius ?? 26,
    Math.hypot(left.x - vertex.x, left.y - vertex.y) / 4,
    Math.hypot(right.x - vertex.x, right.y - vertex.y) / 4,
  );
  const square = options.square && options.rightAngle && Math.abs(Math.abs(span) - Math.PI / 2) < 1e-6;
  const points = square
    ? [at(start, radius * 0.7), at(middle, radius * 0.7 * Math.SQRT2), at(end, radius * 0.7)]
    : Array.from({ length: 13 }, (_, index) => at(start + (span * index) / 12, radius));

  return {
    arc: {
      id: 'angle-' + features[0],
      features,
      label: (square ? 'Right angle ' : 'Angle arc ') + features[0],
      tone: 'accent',
      kind: 'path',
      stroke: options.emphasized ? 2.2 : 1.3,
      points,
    } satisfies Primitive,
    vertexLabel: at(middle + Math.PI, 17),
    anchor: square ? at(middle, radius * 0.99) : vertex,
    square,
    positions: [
      square ? at(middle, radius + 22) : at(middle + Math.PI, 43),
      at(middle, radius + 30),
      at(middle + Math.PI, 43),
      at(middle + Math.PI - 0.7, 47),
      at(middle + Math.PI + 0.7, 47),
      at(middle + Math.PI, 63),
      at(middle + Math.PI - 1.1, 64),
      at(middle + Math.PI + 1.1, 64),
      at(middle - 0.32, radius + 39),
      at(middle + 0.32, radius + 39),
    ],
  };
}
