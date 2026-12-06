import type { Point, Primitive } from '../scene/model';

export interface AnnotationSegment {
  from: Point;
  to: Point;
}

export interface MeasurementAnnotationLabel extends Point {
  id: string;
  key: string;
  aliases?: string[] | undefined;
  anchor?: Point | undefined;
  positions?: Point[] | undefined;
  placement?: 'dimension' | 'angle' | 'right-angle' | undefined;
}

export function shiftPoint(point: Point, direction: Point, distance: number): Point {
  return { x: point.x + direction.x * distance, y: point.y + direction.y * distance };
}

export function dimensionAnnotation(
  segment: AnnotationSegment,
  interior: Point,
  features: string[],
  drawLines: boolean,
): { elements: Primitive[]; positions: Point[]; anchor: Point; normal: Point } | undefined {
  const { from, to } = segment;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length < 1) return;

  const direction = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  const center = shiftPoint(from, direction, length / 2);
  let normal = { x: -direction.y, y: direction.x };
  if ((interior.x - center.x) * normal.x + (interior.y - center.y) * normal.y > 0) {
    normal = { x: -normal.x, y: -normal.y };
  }

  const offset = drawLines ? 26 + Math.abs(normal.x) * 12 : 17 + Math.abs(normal.x) * 20;
  const start = shiftPoint(from, normal, offset);
  const end = shiftPoint(to, normal, offset);
  const id = 'dimension-' + features[0];
  const elements: Primitive[] = [];
  const stroke = (suffix: string, from: Point, to: Point, weight = 1): Primitive => ({
    id: id + '-' + suffix,
    features,
    kind: 'line',
    tone: 'accent',
    ...from,
    x2: to.x,
    y2: to.y,
    stroke: weight,
  });

  if (drawLines) {
    elements.push(
      stroke('line', start, end, 1.15),
      stroke('extension-start', shiftPoint(from, normal, 5), shiftPoint(start, normal, 6)),
      stroke('extension-end', shiftPoint(to, normal, 5), shiftPoint(end, normal, 6)),
    );
    for (const [index, point] of [start, end].entries()) {
      const head = shiftPoint(point, direction, index === 0 ? 7 : -7);
      elements.push({
        id: id + '-end-' + index,
        features,
        kind: 'path',
        tone: 'accent',
        points: [point, shiftPoint(head, normal, 3), shiftPoint(head, normal, -3)],
        filled: true,
      });
    }
  }

  const label = shiftPoint(center, normal, offset);
  return {
    elements,
    anchor: label,
    normal,
    positions: [0, -0.23, 0.23, -0.37, 0.37].map((fraction) =>
      shiftPoint(label, direction, length * fraction),
    ),
  };
}
