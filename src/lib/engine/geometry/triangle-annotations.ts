import type { Point, Primitive } from '../scene/model';
import { angleAnnotation } from './angle-annotations';
import {
  dimensionAnnotation,
  type AnnotationSegment,
  type MeasurementAnnotationLabel,
} from './dimension-annotations';
import { geometryVisible, type GeometryPresentation } from './presentation';
import type { TriangleAngle } from './triangle-model';
import type { TriangleProjection } from './triangle-projection';

interface Corner {
  angle: TriangleAngle;
  point: Point;
}

interface Side extends AnnotationSegment {
  key: string;
}

export function triangleAnnotations(
  corners: Corner[],
  sides: Side[],
  altitude: AnnotationSegment | undefined,
  coincidentSide: string | undefined,
  separateHeight: boolean,
  triangle: TriangleProjection,
  markedAngles: ReadonlySet<string>,
  settings?: GeometryPresentation,
): { elements: Primitive[]; labels: MeasurementAnnotationLabel[] } {
  const elements: Primitive[] = [];
  const labels: MeasurementAnnotationLabel[] = [];
  const show = (key: Parameters<typeof geometryVisible>[1]) => geometryVisible(settings, key);

  const angles = corners.flatMap(({ angle, point }) => {
    const [left, right] = corners.filter((other) => other.angle !== angle);
    if (!left || !right) return [];
    const annotation = angleAnnotation([angle], point, left.point, right.point, {
      rightAngle: Math.abs((triangle.facts.get(angle)?.value ?? 0) - 90) < 1e-7,
      square: show('indicators'),
      emphasized: triangle.settings.reference === angle,
    });
    elements.push({
      id: 'triangle-corner-' + angle,
      features: [angle],
      kind: 'circle',
      tone: 'accent',
      radius: 3,
      ...point,
    });
    if (show('vertices') && (markedAngles.has(angle) || !show('labels') || !show('angles'))) {
      const label = annotation.vertexLabel;
      elements.push({
        id: 'triangle-vertex-' + angle,
        features: [angle],
        kind: 'text',
        text: angle,
        size: 16,
        italic: true,
        anchor: 'middle',
        tone: 'ink',
        x: label.x,
        y: label.y + 5,
      });
    }
    if (show('angles')) elements.push({ ...annotation.arc, id: 'triangle-angle-' + angle });
    return [{ angle, vertex: point, ...annotation }];
  });

  const interior = corners.reduce(
    (sum, { point }) => ({ x: sum.x + point.x / corners.length, y: sum.y + point.y / corners.length }),
    { x: 0, y: 0 },
  );

  const addLabel = (
    key: string,
    anchor: Point,
    positions: Point[],
    placement: MeasurementAnnotationLabel['placement'],
    aliases?: string[],
  ) => {
    if (!show('labels')) return;
    labels.push({
      ...(positions[0] ?? anchor),
      key,
      id: 'triangle-label-' + key,
      aliases,
      anchor,
      positions,
      placement,
    });
  };

  for (const side of sides) {
    const alignedHeight = side.key === coincidentSide && show('height');
    if (!show('sides') && !alignedHeight) continue;
    const key = show('sides') ? side.key : 'h';
    const aliases = alignedHeight && key !== 'h' && !separateHeight ? ['h'] : [];
    const annotation = dimensionAnnotation(
      side,
      interior,
      [key, ...aliases],
      show('dimensionLines') && show('labels'),
    );
    if (!annotation) continue;
    elements.push(...annotation.elements);
    const preferred = {
      x: annotation.anchor.x + annotation.normal.x * 18,
      y: annotation.anchor.y + annotation.normal.y * 18,
    };
    addLabel(key, annotation.anchor, [preferred, ...annotation.positions], 'dimension', aliases);
    if (alignedHeight && separateHeight && key !== 'h') {
      const anchor = annotation.positions[2] ?? annotation.anchor;
      addLabel('h', anchor, [anchor], 'dimension');
    }
  }

  if (altitude && !coincidentSide && show('height')) {
    const { from, to } = altitude;
    const center = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    addLabel(
      'h',
      center,
      [center, { ...center, y: center.y + 24 }, { ...center, y: center.y - 24 }],
      'dimension',
    );
    const base = sides.find(({ key }) => key === triangle.settings.base);
    if (base && show('indicators')) {
      const [first, last] = [base.from, base.to];
      const distance = (point: Point) => Math.hypot(point.x - from.x, point.y - from.y);
      const direction = distance(first) > distance(last) ? first : last;
      const { arc } = angleAnnotation(['h', base.key], from, to, direction, {
        rightAngle: true,
        square: true,
        emphasized: false,
        radius: 11,
      });
      elements.push({ ...arc, id: 'geometry-height-right-angle', label: 'Perpendicular height foot' });
    }
  }

  if (show('angles')) {
    for (const { angle, anchor, vertex, vertexLabel, positions, square } of angles) {
      if (show('vertices') && !markedAngles.has(angle)) {
        addLabel(angle, vertex, [vertexLabel, ...positions], 'angle');
      } else {
        addLabel(angle, anchor, positions, square ? 'right-angle' : 'angle');
      }
    }
  }

  return { elements, labels };
}

export function triangleSideRoles(triangle: TriangleProjection): string | undefined {
  const angles = ['A', 'B', 'C'] as const;
  const ninety = angles.find((key) => Math.abs((triangle.facts.get(key)?.value ?? 0) - 90) < 1e-7);
  const reference = triangle.settings.reference;
  if (!ninety || ninety === reference) return;
  const adjacent = angles.find((angle) => angle !== reference && angle !== ninety);
  return (
    'Opposite ' +
    reference.toLowerCase() +
    ', adjacent ' +
    adjacent?.toLowerCase() +
    ', hypotenuse ' +
    ninety.toLowerCase()
  );
}
