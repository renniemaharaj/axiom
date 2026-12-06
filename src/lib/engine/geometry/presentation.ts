import { isRelation, parse, ungroup, type Expr } from '../mathematics/expression';
import { findUnit, type UnitId } from '../measurement/units';
import type { GeometryProjection } from './geometry';

export const geometryVisibility = {
  labels: 'Dimension labels',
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
};

export type GeometryVisibilityKey = keyof typeof geometryVisibility;

export interface GeometryPresentation {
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
  return settings?.visibility?.[key] ?? !['perimeter', 'grid', 'diagonals'].includes(key);
}

export function parseDimensionSource(source: string, fallback: UnitId): { text: string; unit: UnitId } {
  const written = source.trim();
  const match = /^(.*\S)\s+([\p{L}]+(?:[²³]|\^[23])?)$/u.exec(written);
  const unitToken = match?.[2]?.replace(/\^2$/, '²').replace(/\^3$/, '³');
  const explicit = unitToken && findUnit(unitToken);
  const text = explicit ? (match?.[1] ?? '').trim() : written;
  const unit = explicit ? explicit.id : fallback;
  if (findUnit(unit)?.dimension !== findUnit(fallback)?.dimension) {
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
