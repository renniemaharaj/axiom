import type { Point } from '../scene/model';

export const defaultVisualScale = 1;
export const minimumVisualScale = 0.35;
export const maximumVisualScale = 8;
const referenceSpan = 172;

export interface DiagramViewport {
  width: number;
  height: number;
  visualScale: number;
  proportional?: boolean;
}

export interface OutlineScale {
  center: Point;
  scale: number;
  minimum: number;
  maximum: number;
  referenceSpan: number;
}

export function fitOutline(viewport: DiagramViewport, span: Point, center: Point): OutlineScale {
  const horizontalGutter = viewport.proportional ? Math.min(184, viewport.width * 0.54) : 112;
  const horizontal = Math.max(
    1,
    viewport.width - horizontalGutter - 2 * Math.abs(center.x - viewport.width / 2),
  );
  const vertical = Math.max(
    1,
    viewport.height - (viewport.proportional ? 102 : 68) - 2 * Math.abs(center.y - viewport.height / 2),
  );
  const reference = viewport.proportional
    ? 0.9 * Math.min(horizontal / span.x, vertical / span.y)
    : referenceSpan;
  const maximum = Math.min(
    maximumVisualScale,
    horizontal / (span.x * reference),
    vertical / (span.y * reference),
  );
  const minimum = Math.min(minimumVisualScale, maximum);

  return {
    center,
    referenceSpan: reference,
    scale: Math.min(maximum, Math.max(minimum, viewport.visualScale)),
    minimum,
    maximum,
  };
}

export function outlineSpan(scale: number, reference = referenceSpan): number {
  return scale * reference;
}

export function edgeResizeDirection(
  tangent: Point,
  radial: Point,
  scale: number,
  reference = referenceSpan,
): Point {
  const length = Math.hypot(tangent.x, tangent.y);
  if (!length) return { x: 1, y: 0 };
  const normal = { x: -tangent.y / length, y: tangent.x / length };
  const distance = radial.x * normal.x + radial.y * normal.y;
  const minimumLeverage = outlineSpan(scale, reference) * 0.07;
  if (Math.abs(distance) >= minimumLeverage) {
    return distance < 0 ? { x: -normal.x, y: -normal.y } : normal;
  }

  // A projected edge near the center can move farther along its length than along its normal.
  const radius = Math.hypot(radial.x, radial.y);
  return radius >= minimumLeverage ? { x: radial.x / radius, y: radial.y / radius } : normal;
}

export function scaleFromEdgeDrag(
  outline: OutlineScale,
  grip: Point,
  direction: Point,
  displacement: Point,
): number {
  const radialX = grip.x - outline.center.x;
  const radialY = grip.y - outline.center.y;
  const leverage = Math.max(
    outlineSpan(outline.scale, outline.referenceSpan) * 0.18,
    radialX * direction.x + radialY * direction.y,
  );
  const travel = displacement.x * direction.x + displacement.y * direction.y;
  return Math.min(outline.maximum, Math.max(outline.minimum, outline.scale * (1 + travel / leverage)));
}
