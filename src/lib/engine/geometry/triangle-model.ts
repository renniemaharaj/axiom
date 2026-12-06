export const triangleSides = ['a', 'b', 'c'] as const;
export const triangleAngles = ['A', 'B', 'C'] as const;
export const triangleKeys = [...triangleSides, ...triangleAngles, 'h', 'K', 'P'] as const;
export type TriangleSide = (typeof triangleSides)[number];
export type TriangleAngle = (typeof triangleAngles)[number];
export type TriangleKey = (typeof triangleKeys)[number];

export const triangleClasses = [
  'general',
  'equilateral',
  'isosceles',
  'scalene',
  'right',
  'acute',
  'obtuse',
] as const;
export type TriangleClass = (typeof triangleClasses)[number];

export const relationshipNames = {
  'base-height': 'Base and height',
  heron: 'Heron’s formula',
  'trig-area': 'Trigonometric area',
  pythagoras: 'Pythagoras',
  altitude: 'Pythagoras for altitude',
  'right-trig': 'Right-triangle trigonometry',
  sine: 'Sine rule',
  cosine: 'Cosine rule',
  'angle-sum': 'Interior angle sum',
  perimeter: 'Perimeter',
  classification: 'Classification',
} as const;
export type TriangleRelationship = keyof typeof relationshipNames;
export const surveyModes = ['bearing', 'elevation', 'depression'] as const;
export interface TriangleSurveySettings {
  mode: (typeof surveyModes)[number];
  observer?: TriangleAngle | undefined;
  against?: TriangleAngle | undefined;
  bearing?: string | undefined;
  observed?: string | undefined;
  clockwise?: boolean | undefined;
  verticalFoot?: boolean | undefined;
}
export const triangleRelationships = [
  'base-height',
  'heron',
  'trig-area',
  'pythagoras',
  'altitude',
  'right-trig',
  'sine',
  'cosine',
  'angle-sum',
  'perimeter',
  'classification',
] as const satisfies readonly TriangleRelationship[];

export interface TriangleSettings {
  base: TriangleSide;
  classification: TriangleClass;
  rightAngle: TriangleAngle;
  apex: TriangleAngle;
  reference: TriangleAngle;
  solution?: number | undefined;
  solutionBasis?: string | undefined;
  areaFormula?: 'base-height' | 'heron' | 'trig-area' | undefined;
  explore?: TriangleRelationship | undefined;
  survey?: TriangleSurveySettings | undefined;
}

export const triangleDefaults: TriangleSettings = {
  base: 'b',
  classification: 'general',
  rightAngle: 'C',
  apex: 'B',
  reference: 'A',
};

export const triangleClassLabels: Record<TriangleClass, string> = {
  general: 'General triangle',
  equilateral: 'Equilateral',
  isosceles: 'Isosceles',
  scalene: 'Scalene',
  right: 'Right-angled',
  acute: 'Acute',
  obtuse: 'Obtuse',
};

export function isTriangleKey(key: string): key is TriangleKey {
  return triangleKeys.some((candidate) => candidate === key);
}
