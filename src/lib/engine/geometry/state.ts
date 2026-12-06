import { required } from '../../invariant';
import { evaluateValue } from '../mathematics/evaluation';
import { format, parse, type Expr } from '../mathematics/expression';
import { convertMeasurement } from '../measurement/measurement';
import { freshIdentities, substituteSymbols } from '../mathematics/structure';
import { dimensionSymbol, parseDimensionSource } from './presentation';
import { conversionFactor, findUnit, type LengthUnit, type UnitId } from '../measurement/units';
import { shapes, type DerivationKind, type ShapeId } from './definitions';

export interface DimensionEntry {
  text: string;
  unit: UnitId;
}

export interface CompositePart {
  shape: 'square' | 'rectangle';
  mode: 'add' | 'subtract';
  x: string;
  y: string;
  width: string;
  height: string;
}

export interface GeometryRepresentation {
  source: Expr;
  expression: Expr;
}

export interface GeometryState {
  shape: ShapeId;
  baseUnit: LengthUnit;
  dimensions: Record<string, DimensionEntry>;
  symbols?: Record<string, string> | undefined;
  representations?: Record<string, GeometryRepresentation> | undefined;
  assignments: Record<string, string>;
  outputUnits: Record<string, UnitId>;
  parts: CompositePart[];
  scales: string[];
  pose: { x: number; y: number; angle: number; reflected: boolean };
  illustration?: DerivationKind | undefined;
}

export function newGeometry(id: ShapeId): GeometryState {
  const shape = required(shapes.get(id), 'Unregistered shape');
  return {
    shape: id,
    baseUnit: 'cm',
    dimensions: Object.fromEntries(
      shape.fields.map((field) => [
        field.key,
        { text: field.initial, unit: field.dimension === 0 ? '1' : 'cm' },
      ]),
    ),
    assignments: {},
    outputUnits: {},
    parts:
      id === 'composite'
        ? [
            { shape: 'rectangle', mode: 'add', x: '0', y: '0', width: '6', height: '4' },
            { shape: 'square', mode: 'add', x: '6', y: '0', width: '2', height: '2' },
          ]
        : [],
    scales: [],
    pose: { x: 0, y: 0, angle: 0, reflected: false },
  };
}

export type GeometryEdit =
  | { kind: 'dimension'; key: string; text: string }
  | { kind: 'dimension-source'; key: string; text: string }
  | { kind: 'rename-dimension'; key: string; name: string }
  | { kind: 'base-unit'; unit: LengthUnit }
  | { kind: 'unit'; key: string; unit: UnitId }
  | { kind: 'output-unit'; key: string; unit: UnitId }
  | { kind: 'assignment'; name: string; text: string }
  | { kind: 'parts'; parts: CompositePart[] }
  | { kind: 'pose'; pose: GeometryState['pose']; label: string }
  | { kind: 'scale'; factor: string }
  | { kind: 'derive'; illustration: DerivationKind };

export function editGeometry(state: GeometryState, edit: GeometryEdit): GeometryState {
  switch (edit.kind) {
    case 'dimension-source': {
      const entry = required(state.dimensions[edit.key], 'Unknown dimension');
      const updated = parseDimensionSource(edit.text, entry.unit);
      return { ...state, dimensions: { ...state.dimensions, [edit.key]: updated } };
    }
    case 'rename-dimension': {
      if (!state.dimensions[edit.key]) throw new Error('Unknown dimension.');
      const name = dimensionSymbol(edit.name);
      if (
        Object.keys(state.dimensions).some(
          (key) => key !== edit.key && (state.symbols?.[key] ?? key) === name,
        ) ||
        shapes.get(state.shape)?.outputs.some((output) => output.symbol === name)
      ) {
        throw new Error('That symbol is already used by another measurement.');
      }
      const previous = state.symbols?.[edit.key] ?? edit.key;
      if (name === previous) return state;

      const symbol: Expr = { id: 'renamed-dimension', kind: 'symbol', value: name };
      const replacements = new Map([[previous, symbol]]);
      const representations =
        state.representations &&
        Object.fromEntries(
          Object.entries(state.representations).map(([key, representation]) => [
            key,
            key.startsWith('formula:')
              ? {
                  source: substituteSymbols(representation.source, replacements),
                  expression: substituteSymbols(representation.expression, replacements),
                }
              : representation,
          ]),
        );
      return { ...state, symbols: { ...state.symbols, [edit.key]: name }, representations };
    }
    case 'base-unit': {
      const unit = edit.unit;
      if (unit === state.baseUnit) return state;
      function convert(written: string): string {
        if (!written.trim()) return written;
        const magnitude = parse(written);
        return format(
          convertMeasurement(
            { magnitude, unit: state.baseUnit },
            unit,
            freshIdentities(magnitude, magnitude.id + '-unit'),
          ).magnitude,
        );
      }
      const parts = state.parts.map((part) => ({
        ...part,
        x: convert(part.x),
        y: convert(part.y),
        width: convert(part.width),
        height: convert(part.height),
      }));
      const from = required(findUnit(state.baseUnit), 'Unknown original unit');
      const to = required(findUnit(unit), 'Unknown default unit');
      const factor = conversionFactor(from, to).toNumber();
      const pose = { ...state.pose, x: state.pose.x * factor, y: state.pose.y * factor };
      if (!Number.isFinite(pose.x) || !Number.isFinite(pose.y)) {
        throw new RangeError('The translated position is outside the supported numerical range.');
      }
      return { ...state, baseUnit: unit, parts, pose };
    }
    case 'dimension':
    case 'unit': {
      const previous = required(state.dimensions[edit.key], 'Unknown dimension');
      if (
        edit.kind === 'unit' &&
        findUnit(edit.unit)?.dimension !== findUnit(previous.unit)?.dimension
      ) {
        throw new RangeError('Incompatible dimension unit.');
      }
      const entry =
        edit.kind === 'dimension' ? { ...previous, text: edit.text } : { ...previous, unit: edit.unit };
      return { ...state, dimensions: { ...state.dimensions, [edit.key]: entry } };
    }
    case 'output-unit': {
      const output = shapes.get(state.shape)?.outputs.find((output) => output.key === edit.key);
      if (!output || findUnit(edit.unit)?.dimension !== output.dimension) {
        throw new RangeError('Incompatible output unit.');
      }
      return { ...state, outputUnits: { ...state.outputUnits, [edit.key]: edit.unit } };
    }
    case 'assignment':
      return { ...state, assignments: { ...state.assignments, [edit.name]: edit.text } };
    case 'parts':
      return { ...state, parts: edit.parts };
    case 'pose': {
      if (![edit.pose.x, edit.pose.y, edit.pose.angle].every(Number.isFinite)) {
        throw new RangeError('Enter finite transformation parameters.');
      }
      return { ...state, pose: edit.pose };
    }
    case 'scale': {
      const factor = evaluateValue(parse(edit.factor));
      if (
        factor.state === 'truth' ||
        factor.state === 'undefined' ||
        (factor.state === 'resolved' && (factor.exact ? factor.exact.n <= 0n : factor.value <= 0))
      ) {
        throw new RangeError('Enter a positive finite scale factor.');
      }
      return { ...state, scales: [...state.scales, edit.factor] };
    }
    case 'derive':
      if (!shapes.get(state.shape)?.derivations?.includes(edit.illustration)) {
        throw new Error('This derivation is unavailable for the shape.');
      }
      return { ...state, illustration: edit.illustration };
  }
}
