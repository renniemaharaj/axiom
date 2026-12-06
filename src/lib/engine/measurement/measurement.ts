import { isAngleUnit } from '../mathematics/trigonometry';
import { operation, parse, type Expr } from '../mathematics/expression';
import { copyTree, rationalTree } from '../mathematics/structure';
import { one } from '../mathematics/rational';
import { required } from '../../invariant';
import { binaryUnits, conversionFactor, findUnit, type UnitId } from './units';

export interface Measurement {
  magnitude: Expr;
  unit: UnitId;
}

export function convertMeasurement(
  measurement: Measurement,
  destination: UnitId,
  allocate: () => string,
): Measurement {
  const from = required(findUnit(measurement.unit), 'Unregistered source unit');
  const to = required(findUnit(destination), 'Unregistered destination unit');
  if (isAngleUnit(from.id) && isAngleUnit(to.id) && from.id !== to.id) {
    const factor = parse(to.id === 'rad' ? 'π/180' : '180/π', allocate());
    return { unit: destination, magnitude: operation(allocate(), '·', measurement.magnitude, factor) };
  }
  const factor = conversionFactor(from, to);

  return {
    unit: destination,
    magnitude: factor.subtract(one).n
      ? operation(allocate(), '·', rationalTree(factor, allocate), measurement.magnitude)
      : measurement.magnitude,
  };
}

export function combineMeasurements(
  first: Measurement,
  operator: '+' | '-' | '·' | '/',
  second: Measurement,
  allocate: () => string,
): Measurement {
  const left = required(findUnit(first.unit), 'Unregistered measurement unit');
  const right = required(findUnit(second.unit), 'Unregistered measurement unit');
  const action = operator === '+' || operator === '-' ? 'add' : operator === '/' ? 'divide' : 'multiply';
  const units = binaryUnits(action, left, right);
  const leftMagnitude = convertMeasurement(first, units.left, allocate).magnitude;
  const rightMagnitude = convertMeasurement(second, units.right, allocate).magnitude;
  return {
    unit: units.result,
    magnitude: operation(allocate(), operator, leftMagnitude, copyTree(rightMagnitude, allocate)),
  };
}
