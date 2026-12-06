import type { Point } from '../scene/model';
import { triangleAngles, type TriangleAngle } from './triangle-model';
import type { TriangleProjection } from './triangle-projection';
import { triangleVertex } from './triangle-rules';

export function triangleSchematic(triangle: TriangleProjection, width: number): Point {
  const { settings, facts } = triangle;
  const base = triangleVertex(settings.base);
  const [left, right] = base.peers;
  const presets: Record<TriangleAngle, number> = { A: 54, B: 62, C: 64 };
  if (settings.classification === 'equilateral') {
    for (const angle of triangleAngles) presets[angle] = 60;
  } else if (settings.classification === 'isosceles' || settings.classification === 'right') {
    const fixed = settings.classification === 'right' ? settings.rightAngle : settings.apex;
    const peers = triangleVertex(fixed).peers;
    presets[fixed] = settings.classification === 'right' ? 90 : 70;
    presets[peers[0].angle] = settings.classification === 'right' ? 36 : 55;
    presets[peers[1].angle] = settings.classification === 'right' ? 54 : 55;
  } else if (settings.classification === 'acute') {
    Object.assign(presets, { A: 72, B: 40, C: 68 });
  } else if (settings.classification === 'obtuse') {
    Object.assign(presets, { A: 112, B: 36, C: 32 });
  } else if (settings.classification === 'scalene') {
    Object.assign(presets, { A: 42, B: 65, C: 73 });
  }

  const known = new Map(
    triangleAngles.flatMap((angle) => {
      const degrees = triangle.classificationConflict ? undefined : facts.get(angle)?.value;
      return degrees === undefined ? [] : [[angle, degrees] as const];
    }),
  );
  const remaining = 180 - [...known.values()].reduce((sum, value) => sum + value, 0);
  const weight = triangleAngles
    .filter((angle) => !known.has(angle))
    .reduce((sum, angle) => sum + presets[angle], 0);
  const radians = (angle: TriangleAngle) => {
    const degrees =
      known.get(angle) ??
      (remaining > 0 && weight ? (presets[angle] * remaining) / weight : presets[angle]);
    return (Math.max(1, Math.min(178, degrees)) * Math.PI) / 180;
  };
  const slope = (width * Math.sin(radians(right.angle))) / Math.sin(radians(base.angle));
  const direction = radians(left.angle);
  return { x: slope * Math.cos(direction), y: slope * Math.sin(direction) };
}
