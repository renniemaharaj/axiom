import type { ConstraintSolution } from './constraint-solver';
import {
  triangleAngles,
  triangleSides,
  type TriangleClass,
  type TriangleKey,
  type TriangleSettings,
} from './triangle-model';
import { triangleVertex, triangleVertices } from './triangle-rules';

export function closeMeasurement(first: number, second: number): boolean {
  return Math.abs(first - second) <= Math.max(Math.abs(first), Math.abs(second)) * 1e-9;
}

export function acceptsTriangle(
  facts: ConstraintSolution<TriangleKey>,
  settings: TriangleSettings,
): boolean {
  const value = (key: TriangleKey) => facts.get(key)?.value;
  const lengths = triangleSides.map(value);
  const angles = triangleAngles.flatMap((key) => value(key) ?? []);
  const sum = angles.reduce((total, angle) => total + angle, 0);
  if (angles.some((angle) => angle <= 0 || angle >= 180)) return false;
  if (angles.length === 3 ? !closeMeasurement(sum, 180) : sum >= 180) return false;

  if (lengths.every((length) => length !== undefined)) {
    const [first, second, largest] = [...lengths].sort((a, b) => a - b);
    if (
      first !== undefined &&
      second !== undefined &&
      largest !== undefined &&
      first <= largest - second
    )
      return false;
  }

  for (const {
    side,
    angle,
    peers: [left, right],
  } of triangleVertices) {
    const opposite = value(side);
    const first = value(left.side);
    const second = value(right.side);
    const degrees = value(angle);
    if (degrees === undefined || opposite === undefined || first === undefined || second === undefined)
      continue;
    const scale = Math.max(opposite, first, second);
    const [a, b, c] = [first / scale, second / scale, opposite / scale] as const;
    const expected = Math.hypot(a - b, 2 * Math.sqrt(a * b) * Math.sin((degrees * Math.PI) / 360));
    if (!closeMeasurement(expected, c)) return false;
  }

  const { classification } = settings;
  const allAngles = angles.length === 3;
  if (classification === 'acute' && angles.some((angle) => angle >= 90 - 1e-8)) return false;
  if (classification === 'obtuse' && allAngles && Math.max(...angles) <= 90 + 1e-8) return false;
  if (classification === 'right') {
    const right = value(settings.rightAngle);
    if (right !== undefined && !closeMeasurement(right, 90)) return false;
  }

  const apex = triangleVertex(settings.apex);
  const [left, right] = apex.peers;
  const equal = (first: TriangleKey, second: TriangleKey) => {
    const a = value(first);
    const b = value(second);
    return a === undefined || b === undefined || closeMeasurement(a, b);
  };
  if (
    classification === 'isosceles' &&
    (!equal(left.side, right.side) || !equal(left.angle, right.angle))
  )
    return false;
  if (classification === 'equilateral') {
    return (
      angles.every((angle) => closeMeasurement(angle, 60)) &&
      equal('a', 'b') &&
      equal('a', 'c') &&
      equal('b', 'c')
    );
  }
  if (classification === 'scalene') {
    return triangleVertices.every(({ side, angle, peers: [peer] }) => {
      const a = value(side);
      const b = value(peer.side);
      const A = value(angle);
      const B = value(peer.angle);
      return (
        (a === undefined || b === undefined || !closeMeasurement(a, b)) &&
        (A === undefined || B === undefined || !closeMeasurement(A, B))
      );
    });
  }
  return true;
}

export function inferredClasses(facts: ConstraintSolution<TriangleKey>): TriangleClass[] {
  const classes: TriangleClass[] = [];
  const lengths = triangleSides.map((side) => facts.get(side)?.value);
  const angles = triangleAngles.map((angle) => facts.get(angle)?.value);
  const equalSides = lengths.every((length) => length !== undefined) ? lengths : angles;
  const [a, b, c] = equalSides;
  if (a !== undefined && b !== undefined && c !== undefined) {
    const pairs = [
      [a, b],
      [a, c],
      [b, c],
    ].filter(([left = 0, right = 0]) => closeMeasurement(left, right)).length;
    if (pairs === 3) classes.push('equilateral');
    if (pairs) classes.push('isosceles');
    else classes.push('scalene');
  }
  if (angles.some((angle) => angle !== undefined && closeMeasurement(angle, 90))) classes.push('right');
  else if (angles.some((angle) => angle !== undefined && angle > 90)) classes.push('obtuse');
  else if (angles.every((angle) => angle !== undefined && angle < 90)) classes.push('acute');
  return classes;
}
