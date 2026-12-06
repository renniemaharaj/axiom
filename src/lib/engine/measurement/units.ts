import { isAngleUnit } from '../mathematics/trigonometry';
import { one, Rational } from '../mathematics/rational';

export type Dimension = 0 | 1 | 2 | 3 | 4;
export type LengthUnit = 'mm' | 'cm' | 'm' | 'km' | 'in' | 'ft' | 'yd' | 'mi';
export type UnitId = 'deg' | 'rad' | '1' | LengthUnit | `${LengthUnit}²` | `${LengthUnit}³` | 'mL' | 'L';

export interface Unit {
  id: UnitId;
  dimension: Dimension;
  scale: Rational;
  label: string;
  base?: LengthUnit;
}

const lengths: [LengthUnit, string][] = [
  ['mm', '0.001'],
  ['cm', '0.01'],
  ['m', '1'],
  ['km', '1000'],
  ['in', '0.0254'],
  ['ft', '0.3048'],
  ['yd', '0.9144'],
  ['mi', '1609.344'],
];

export const units: readonly Unit[] = [
  { id: 'deg', dimension: 4, scale: one, label: 'Degrees' },
  { id: 'rad', dimension: 4, scale: one, label: 'Radians' },
  { id: '1', dimension: 0, scale: one, label: 'Unitless' },
  ...lengths.flatMap(([base, written]): Unit[] => {
    const scale = Rational.decimal(written);
    return [
      { id: base, base, dimension: 1, scale, label: base },
      { id: `${base}²`, base, dimension: 2, scale: scale.power(2n), label: `${base}²` },
      { id: `${base}³`, base, dimension: 3, scale: scale.power(3n), label: `${base}³` },
    ];
  }),
  { id: 'mL', dimension: 3, scale: Rational.decimal('0.000001'), label: 'mL' },
  { id: 'L', dimension: 3, scale: Rational.decimal('0.001'), label: 'L' },
];

const registry = new Map<string, Unit>(units.map((unit) => [unit.id, unit]));

export function findUnit(id: string): Unit | undefined {
  return registry.get(id);
}

export function unitFor(base: LengthUnit, dimension: Dimension): UnitId {
  switch (dimension) {
    case 0:
      return '1';
    case 1:
      return base;
    case 2:
      return `${base}²`;
    case 3:
      return `${base}³`;
    case 4:
      return 'deg';
  }
}

export function conversionFactor(from: Unit, to: Unit): Rational {
  if (from.dimension !== to.dimension || (isAngleUnit(from.id) && from.id !== to.id)) {
    throw new RangeError('Incompatible measurement dimensions');
  }
  return from.scale.divide(to.scale);
}

export interface UnitOperation {
  left: UnitId;
  right: UnitId;
  result: UnitId;
}

export function binaryUnits(
  operator: 'add' | 'multiply' | 'divide',
  first: Unit,
  second: Unit,
): UnitOperation {
  if (operator === 'add') {
    if (first.dimension !== second.dimension)
      throw new RangeError('Incompatible measurement dimensions');
    return { left: first.id, right: first.id, result: first.id };
  }

  if (isAngleUnit(first.id) || isAngleUnit(second.id)) {
    if (operator === 'divide' && isAngleUnit(first.id) && isAngleUnit(second.id)) {
      return { left: first.id, right: first.id, result: '1' };
    }
    if (isAngleUnit(first.id) && !second.dimension) {
      return { left: first.id, right: second.id, result: first.id };
    }
    if (operator === 'multiply' && !first.dimension && isAngleUnit(second.id)) {
      return { left: first.id, right: second.id, result: second.id };
    }
    throw new RangeError('Incompatible measurement dimensions');
  }
  if (!second.dimension) return { left: first.id, right: second.id, result: first.id };
  if (!first.dimension && operator === 'multiply') {
    return { left: first.id, right: second.id, result: second.id };
  }

  const dimension =
    operator === 'multiply' ? first.dimension + second.dimension : first.dimension - second.dimension;
  if (dimension !== 0 && dimension !== 1 && dimension !== 2 && dimension !== 3) {
    throw new RangeError('Unsupported measurement dimension');
  }

  const base = first.base ?? second.base ?? 'm';
  return {
    left: unitFor(base, first.dimension),
    right: unitFor(base, second.dimension),
    result: unitFor(base, dimension),
  };
}
