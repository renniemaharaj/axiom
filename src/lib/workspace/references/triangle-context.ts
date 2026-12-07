import {
  triangleAngles,
  triangleSides,
  type TriangleAngle,
  type TriangleClass,
  type TriangleSide,
} from '../../engine/geometry/triangle-model';
import { closeMeasurement } from '../../engine/geometry/triangle-validation';
import type { VisualItem } from '../project';
import { applies, type Applicability } from './model';

export function triangleClass(
  parent: VisualItem,
  classification: TriangleClass,
): Applicability | undefined {
  const triangle = parent.geometry?.triangle;
  if (!triangle) return;

  if (
    triangle.outputsBlocked ||
    triangle.status === 'impossible' ||
    triangle.status === 'contradictory'
  ) {
    return { state: 'unavailable', reason: 'Resolve conflicting or impossible measurements first.' };
  }

  if (triangle.inferred.includes(classification) || triangle.settings.classification === classification)
    return applies;

  const angles = triangleAngles.map((key) => triangle.facts.get(key)?.value);
  const sides = triangleSides.map((key) => triangle.facts.get(key)?.value);
  const selected = triangle.settings.classification;
  const sideClasses: TriangleClass[] = ['equilateral', 'isosceles', 'scalene'];
  const angleClasses: TriangleClass[] = ['right', 'acute', 'obtuse'];
  const incompatibleSides =
    (classification === 'scalene' && (selected === 'isosceles' || selected === 'equilateral')) ||
    (selected === 'scalene' && sideClasses.includes(classification)) ||
    (classification === 'equilateral' &&
      sides.some(
        (value, index) =>
          value !== undefined &&
          sides.slice(index + 1).some((other) => other !== undefined && !closeMeasurement(value, other)),
      ));
  const knownObtuse = angles.some((angle) => angle !== undefined && angle > 90);
  const incompatibleAngles =
    angleClasses.includes(classification) &&
    (angleClasses.some(
      (other) => other !== classification && (triangle.inferred.includes(other) || selected === other),
    ) ||
      (classification === 'right' && selected === 'equilateral') ||
      (classification === 'obtuse' && selected === 'equilateral') ||
      ((classification === 'acute' || classification === 'right') && knownObtuse));
  const incompatibleEquilateral =
    classification === 'equilateral' &&
    (selected === 'obtuse' ||
      selected === 'right' ||
      angles.some((angle) => angle !== undefined && !closeMeasurement(angle, 60)));

  if (
    incompatibleSides ||
    incompatibleAngles ||
    incompatibleEquilateral ||
    (sideClasses.includes(classification) &&
      (sides.every((side) => side !== undefined) || angles.every((angle) => angle !== undefined)))
  ) {
    return { state: 'unavailable', reason: 'The current measurements or classification rule this out.' };
  }

  if (classification === 'isosceles') {
    for (const values of [sides, angles]) {
      const [a, b, c] = values;
      if (
        (a !== undefined && b !== undefined && closeMeasurement(a, b)) ||
        (b !== undefined && c !== undefined && closeMeasurement(b, c)) ||
        (a !== undefined && c !== undefined && closeMeasurement(a, c))
      )
        return applies;
    }
  }

  return {
    state: 'possible',
    reason: 'More side or angle measurements are needed to establish this classification.',
  };
}

interface RightTriangle {
  angle: TriangleAngle;
  hypotenuse: TriangleSide;
  first: TriangleSide;
  second: TriangleSide;
  lengths?: { a: number; b: number } | undefined;
}

export function rightTriangle(parent: VisualItem | undefined): RightTriangle | undefined {
  const triangle = parent?.geometry?.triangle;
  if (!parent || !triangle || triangleClass(parent, 'right')?.state !== 'applies') return;
  const angle = triangleAngles.find((key) => closeMeasurement(triangle.facts.get(key)?.value ?? 0, 90));
  if (!angle) return;

  const hypotenuse = triangleSides.find((key) => key.toUpperCase() === angle);
  const [first, second] = triangleSides.filter((key) => key !== hypotenuse);
  if (!hypotenuse || !first || !second) return;

  const a = triangle.facts.get(first)?.value;
  const b = triangle.facts.get(second)?.value;
  return {
    angle,
    hypotenuse,
    first,
    second,
    lengths: triangle.status === 'determined' && a && b ? { a, b } : undefined,
  };
}
