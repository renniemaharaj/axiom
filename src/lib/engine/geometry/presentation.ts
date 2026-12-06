import { isRelation, parse, ungroup, type Expr } from '../mathematics/expression';
import { findUnit, type Dimension, type UnitId } from '../measurement/units';
import type { GeometryProjection } from './geometry';
import type { DimensionField } from './definitions';
import type { AngleUnit } from '../mathematics/trigonometry';

export const geometryVisibility = {
  labels: 'Dimension labels',
  angles: 'Angle measurements and arcs',
  vertices: 'Vertex labels',
  values: 'Measurement values',
  roles: 'Opposite, adjacent and hypotenuse labels',
  overlay: 'Formula inside shape',
  formulas: 'Formulas in rows',
  results: 'Results in rows',
  shading: 'Area shading',
  perimeter: 'Highlight perimeter',
  grid: 'Measurement grid',
  diagonals: 'Diagonals',
  height: 'Perpendicular heights',
  construction: 'Construction lines',
  indicators: 'Right-angle, equal-side and parallel markers',
  dimensionLines: 'Dimension lines',
  sides: 'Side measurements',
  given: 'Given parameters',
  derived: 'Derived measurements',
  reference: 'Reference formulas',
};

export type GeometryVisibilityKey = keyof typeof geometryVisibility;
export const annotationLevels = {
  symbols: 'Symbol only',
  values: 'Computed values',
  relationships: 'Full mathematical relationships',
} as const;
export type AnnotationLevel = keyof typeof annotationLevels;

export interface GeometryPresentation {
  angleUnit?: AngleUnit | undefined;
  annotationLevel?: AnnotationLevel | undefined;
  showAllInputs?: boolean | undefined;
  outputs?: string[] | undefined;
  visibility?: Partial<Record<GeometryVisibilityKey, boolean | undefined>> | undefined;
  precision?: number | undefined;
  format?: 'exact' | 'decimal' | 'scientific' | undefined;
}

export function defaultGeometryOutputs(geometry: GeometryProjection): string[] {
  if (geometry.definition.dimension === 3) return ['surface', 'volume'];
  return geometry.state.shape === 'rectangle'
    ? ['area', 'perimeter', 'diagonal']
    : ['area', 'perimeter'];
}

export function geometryVisible(
  settings: GeometryPresentation | undefined,
  key: GeometryVisibilityKey,
): boolean {
  return settings?.visibility?.[key] ?? !['perimeter', 'grid', 'diagonals', 'roles'].includes(key);
}

export function geometryPresentation(
  geometry: GeometryProjection,
  settings: GeometryPresentation | undefined,
): GeometryPresentation {
  if (!geometry.triangle) return settings ?? {};
  return { ...settings, visibility: { overlay: false, ...settings?.visibility } };
}

export function roundedAnglePresentation(settings?: GeometryPresentation): GeometryPresentation {
  return {
    ...settings,
    format: settings?.format === 'scientific' ? 'scientific' : 'decimal',
    precision: settings?.precision ?? 4,
  };
}

export function geometryInputFields(
  geometry: GeometryProjection,
  connected: ReadonlySet<string>,
  settings?: GeometryPresentation,
): DimensionField[] {
  return geometry.definition.fields.filter(({ key }) => {
    if (!geometry.triangle || settings?.showAllInputs || connected.has(key)) return true;
    const reading = geometry.dimensions.get(key);
    if (reading?.measurementState === 'derived' || reading?.measurementState === 'classification') {
      return false;
    }
    if (reading?.result.state !== 'resolved') return true;
    return geometry.triangle.status !== 'determined' && reading.measurementState === 'explicit';
  });
}

export function parseDimensionSource(
  source: string,
  fallback: UnitId,
  dimension: Dimension | undefined = findUnit(fallback)?.dimension,
): { text: string; unit: UnitId } {
  const written = source.trim();
  const match = /^(.*\S)\s+([\p{L}]+(?:[²³]|\^[23])?)$/u.exec(written);
  const unitToken = match?.[2]?.replace(/\^2$/, '²').replace(/\^3$/, '³');
  const explicit = unitToken && findUnit(unitToken);
  const text = explicit ? (match?.[1] ?? '').trim() : written;
  const unit = explicit ? explicit.id : fallback;
  if (unit !== '1' && findUnit(unit)?.dimension !== dimension) {
    throw new Error('The unit must match the dimension.');
  }
  if (text) {
    const root = ungroup(parse(text));
    if (root.kind === 'operation' && (isRelation(root.op) || root.op === '∨')) {
      throw new Error('Enter a numerical or algebraic magnitude.');
    }
  }
  return { text, unit };
}

export function dimensionSymbol(name: string): string {
  const tree: Expr = ungroup(parse(name));
  if (tree.kind !== 'symbol' || tree.value === 'π' || tree.value === 'e') {
    throw new Error('Enter a distinct variable symbol, such as l or l_1.');
  }
  return tree.value;
}
