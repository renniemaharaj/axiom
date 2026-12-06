import { describe, expect, it } from 'vitest';
import { evaluateValue, sameQuantity, type Quantity } from '../src/lib/engine/mathematics/evaluation';
import { parse } from '../src/lib/engine/mathematics/expression';
import { Rational } from '../src/lib/engine/mathematics/rational';
import { combineMeasurements, convertMeasurement } from '../src/lib/engine/measurement/measurement';
import type { UnitId } from '../src/lib/engine/measurement/units';

let next = 0;
const allocate = () => 'unit-' + ++next;
const evaluated = (written: string, values: [string, Quantity][]) =>
  evaluateValue(parse(written), { values: new Map(values), blocked: new Map<string, string>() });
const measured = (written: string, unit: UnitId): Quantity => {
  const exact = Rational.decimal(written);
  return { state: 'resolved', value: exact.toNumber(), exact, unit };
};

describe('shared measurement', () => {
  it.each<[UnitId, UnitId, string]>([
    ['m', 'cm', '100'],
    ['m²', 'cm²', '10000'],
    ['m³', 'cm³', '1000000'],
    ['L', 'cm³', '1000'],
    ['mL', 'cm³', '1'],
    ['in', 'mm', '127/5'],
    ['mi', 'yd', '1760'],
    ['ft²', 'in²', '144'],
    ['yd³', 'ft³', '27'],
  ])('converts %s to %s exactly, including a symbolic round trip', (from, to, expected) => {
    const input = { unit: from, magnitude: parse('x') };
    const scope = { values: new Map([['x', measured('1', '1')]]), blocked: new Map<string, string>() };
    const converted = convertMeasurement(input, to, allocate);
    const result = evaluateValue(converted.magnitude, scope);
    expect(result.state === 'resolved' && result.exact?.toString()).toBe(expected);
    const restored = convertMeasurement(converted, from, allocate);
    expect(evaluateValue(restored.magnitude, scope)).toMatchObject({ state: 'resolved', value: 1 });
  });

  it('combines mixed units before constructing symbolic arithmetic', () => {
    const result = combineMeasurements(
      { unit: 'm', magnitude: parse('x + 1') },
      '·',
      { unit: 'cm', magnitude: parse('25') },
      allocate,
    );
    expect(result.unit).toBe('m²');
    expect(
      evaluateValue(result.magnitude, {
        values: new Map([['x', measured('2', '1')]]),
        blocked: new Map<string, string>(),
      }),
    ).toMatchObject({ state: 'resolved', value: 0.75 });
  });

  it('propagates dimensional arithmetic through the ordinary evaluator', () => {
    const a = measured('1', 'm');
    const b = measured('25', 'cm');
    const c = measured('2', 'm²');
    const d = measured('1000', 'L');
    const values: [string, Quantity][] = [
      ['a', a],
      ['b', b],
      ['c', c],
      ['d', d],
    ];
    expect(evaluated('a+b', values)).toMatchObject({ value: 1.25, unit: 'm' });
    expect(evaluated('a*b', values)).toMatchObject({ value: 0.25, unit: 'm²' });
    expect(evaluated('c*b', values)).toMatchObject({ value: 0.5, unit: 'm³' });
    expect(evaluated('c/a', values)).toMatchObject({ value: 2, unit: 'm' });
    expect(evaluated('d/c', values)).toMatchObject({ value: 0.5, unit: 'm' });
    expect(evaluated('a+c', values)).toMatchObject({ state: 'undefined' });
    expect(evaluated('c*d', values)).toMatchObject({ state: 'undefined' });
    expect(evaluated('sqrt(c*2)', values)).toMatchObject({ value: 2, unit: 'm' });
    expect(sameQuantity(a, measured('100', 'cm'))).toBe(true);
    expect(sameQuantity(a, measured('1', 'm²'))).toBe(false);
  });

  it('rejects conversions across dimensions', () => {
    expect(() => convertMeasurement({ unit: 'm²', magnitude: parse('1') }, 'cm³', allocate)).toThrow(
      'Incompatible',
    );
  });
});
