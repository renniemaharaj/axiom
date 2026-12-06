import { describe, expect, it } from 'vitest';
import { Rational } from '../src/lib/engine/mathematics/rational';
import { format, parse } from '../src/lib/engine/mathematics/expression';
import { evaluateValue, type Quantity } from '../src/lib/engine/mathematics/evaluation';
import {
  geometryLabel,
  projectGeometry,
  reverseGeometry,
  type GeometryProjection,
} from '../src/lib/engine/geometry/geometry';
import { type ShapeId } from '../src/lib/engine/geometry/definitions';
import {
  newGeometry,
  editGeometry,
  type CompositePart,
  type GeometryState,
} from '../src/lib/engine/geometry/state';
import { geometryDiagram } from '../src/lib/engine/geometry/visualization';
import { semanticLabel } from '../src/lib/engine/mathematics/semantics';
import { traceRule } from '../src/lib/engine/transformations/registry';

function output(projection: GeometryProjection, key: string) {
  const result = projection.outputs.find((entry) => entry.definition.key === key);
  if (!result) throw new Error('Missing output ' + key);
  return result;
}

function change(state: GeometryState, fields: Record<string, string>) {
  return Object.entries(fields).reduce(
    (current, [key, text]) => editGeometry(current, { kind: 'dimension', key, text }),
    state,
  );
}

const formulas: [ShapeId, Record<string, number>][] = [
  ['square', { area: 16, perimeter: 16, diagonal: Math.sqrt(32) }],
  ['rectangle', { area: 15, perimeter: 16, diagonal: Math.sqrt(34) }],
  ['triangle', { area: 6, perimeter: 12 }],
  ['parallelogram', { area: 15, perimeter: 18 }],
  ['trapezium', { area: 18, perimeter: 20 }],
  ['rhombus', { area: 24, perimeter: 20 }],
  ['kite', { area: 24, perimeter: 20 }],
  ['regular-polygon', { area: 16, perimeter: 16 }],
  ['composite', { area: 28, perimeter: 24, 'cutout-boundary': 0 }],
  ['cube', { surface: 54, volume: 27, base: 9, face: 9, lateral: 36 }],
  ['cuboid', { surface: 62, volume: 30, base: 15, 'length-face': 10, 'width-face': 6, lateral: 32 }],
  [
    'triangular-prism',
    {
      surface: 84,
      volume: 36,
      base: 6,
      'base-perimeter': 12,
      lateral: 72,
      'face-a': 18,
      'face-b': 24,
      'face-c': 30,
    },
  ],
  [
    'square-pyramid',
    {
      surface: 96,
      volume: 48,
      lateral: 60,
      base: 36,
      'slant-length': 5,
      'slant-width': 5,
      'length-face': 15,
      'width-face': 15,
      'lateral-edge': Math.sqrt(34),
    },
  ],
  [
    'rectangular-pyramid',
    {
      surface: 44 + 12 * Math.sqrt(5),
      volume: 32,
      lateral: 20 + 12 * Math.sqrt(5),
      base: 24,
      'slant-length': Math.sqrt(20),
      'slant-width': 5,
      'length-face': 3 * Math.sqrt(20),
      'width-face': 10,
      'lateral-edge': Math.sqrt(29),
    },
  ],
];

describe('geometry formulas', () => {
  it.each(formulas)(
    'verifies all declared %s outputs against independently computed values',
    (shape, expected) => {
      const geometry = projectGeometry(newGeometry(shape));
      expect(geometry.outputs.map((item) => item.definition.key).sort()).toEqual(
        Object.keys(expected).sort(),
      );
      for (const [key, answer] of Object.entries(expected)) {
        const item = output(geometry, key);
        expect(item.status, geometryLabel(item)).toBe('valid');
        expect(item.result.state === 'resolved' && item.result.value).toBeCloseTo(answer, 9);
      }
    },
  );

  it('uses exact fractional, decimal and mixed-unit inputs', () => {
    let rectangle = change(newGeometry('rectangle'), { l: '3/2', w: '0.25' });
    rectangle = editGeometry(rectangle, { kind: 'unit', key: 'l', unit: 'm' });
    rectangle = editGeometry(rectangle, { kind: 'output-unit', key: 'area', unit: 'mm²' });
    expect(output(projectGeometry(rectangle), 'area').result).toMatchObject({
      value: 3750,
      exact: new Rational(3750n),
      unit: 'mm²',
    });
  });

  it.each(['0.000001', '1000000000'])('retains exact unit powers at side length %s', (value) => {
    const state = change(newGeometry('cube'), { s: value });
    const expected = value === '0.000001' ? new Rational(1n, 10n ** 18n) : new Rational(10n ** 27n);
    expect(output(projectGeometry(state), 'volume').result).toMatchObject({ exact: expected });
  });

  it('allows a non-right triangle and rejects inconsistent perpendicular heights', () => {
    const triangle = change(newGeometry('triangle'), { a: '5', b: '6', c: '5', h: '4' });
    expect(output(projectGeometry(triangle), 'area').result).toMatchObject({ value: 12 });
    expect(output(projectGeometry(triangle), 'perimeter').result).toMatchObject({ value: 16 });
    const conflicting = projectGeometry(change(triangle, { h: '3' }));
    expect(conflicting.dimensions.get('h')?.measurementState).toBe('conflicting');
    expect(output(conflicting, 'area').result).toMatchObject({ value: 12 });
    expect(output(conflicting, 'perimeter').result).toMatchObject({ value: 16 });
  });

  it('accepts either rhombus area formula with matching results', () => {
    const original = newGeometry('rhombus');
    const base = change(original, { h: '24/5', d_1: '', d_2: '' });
    expect(output(projectGeometry(base), 'area').result).toMatchObject({ value: 24 });
    expect(output(projectGeometry(original), 'area').result).toMatchObject({ value: 24 });
    expect(output(projectGeometry(change(original, { h: '4' })), 'area').status).toBe('invalid');
  });

  it('keeps area available with missing sides, and reports impossible or degenerate triangles', () => {
    const original = newGeometry('triangle');
    const incomplete = projectGeometry(change(original, { a: '', c: '', h: '3' }));
    expect(output(incomplete, 'area').result).toMatchObject({ value: 6 });
    expect(output(incomplete, 'perimeter').status).toBe('incomplete');
    for (const side of ['0', '-2', '7', '8']) {
      expect(output(projectGeometry(change(original, { c: side })), 'perimeter').status).toBe('invalid');
    }
  });

  it('enforces side counts and apothem consistency for regular polygons', () => {
    const polygon = newGeometry('regular-polygon');
    for (const count of ['2', '7/2', '-4']) {
      expect(output(projectGeometry(change(polygon, { n: count })), 'area').status).toBe('invalid');
    }
    expect(output(projectGeometry(change(polygon, { n: '6' })), 'area').status).toBe('invalid');
    expect(
      output(projectGeometry(change(polygon, { n: '6', a: '2sqrt(3)' })), 'area').result,
    ).toMatchObject({ state: 'resolved', value: 24 * Math.sqrt(3) });
  });

  it('retains algebraic expressions and their domains through shared transformations', () => {
    const rectangle = change(newGeometry('rectangle'), { l: '2x+3', w: 'x' });
    const geometry = projectGeometry(rectangle);
    const area = output(geometry, 'area');
    const perimeter = output(geometry, 'perimeter');
    expect(area.status).toBe('unresolved');
    expect(area.conditions).toEqual(['Required: 2x+3>0', 'Required: x>0']);
    expect(perimeter.measurement && format(perimeter.measurement.magnitude)).toBe('(2x+3)+x+(2x+3)+x');
    const expression = area.measurement?.magnitude ?? parse('0');
    const expanded =
      traceRule(expression, { rule: 'expand', source: expression.id }).at(-1)?.after ?? expression;
    const value = { state: 'resolved', value: 3, exact: new Rational(3n) } satisfies Quantity;
    expect(
      evaluateValue(expanded, { values: new Map([['x', value]]), blocked: new Map<string, string>() }),
    ).toMatchObject({ value: 27 });
    let assigned = editGeometry(rectangle, { kind: 'assignment', name: 'x', text: '3' });
    expect(output(projectGeometry(assigned), 'perimeter').result).toMatchObject({
      value: 24,
      unit: 'cm',
    });
    assigned = editGeometry(rectangle, { kind: 'assignment', name: 'x', text: '-1' });
    expect(output(projectGeometry(assigned), 'area').status).toBe('invalid');
  });

  it('builds reverse equations in compatible units for the existing solver', () => {
    const rectangle = projectGeometry(change(newGeometry('rectangle'), { l: 'x', w: '5' }));
    const equation = reverseGeometry(output(rectangle, 'area'), '4000', 'mm²');
    expect(semanticLabel(equation)).toBe('x = 8');
    expect(() => reverseGeometry(output(rectangle, 'area'), '40', 'cm')).toThrow('Incompatible');
    const ambiguous = projectGeometry(change(newGeometry('rectangle'), { l: 'x', w: 'y' }));
    expect(semanticLabel(reverseGeometry(output(ambiguous, 'area'), '40', 'cm²'))).toBe('');
  });
});

describe('geometry invariants', () => {
  it.each(formulas)(
    'rigid motions preserve %s and uniform scales follow dimensional exponents',
    (shape) => {
      const state = newGeometry(shape);
      const baseline = projectGeometry(state);
      for (const factor of [0.5, 2, 3, 7]) {
        const transformed = editGeometry(state, {
          kind: 'pose',
          pose: { x: 7, y: -8, angle: 127, reflected: true },
          label: 'Rigid motion',
        });
        const rigid = projectGeometry(transformed);
        const scaled = projectGeometry(
          editGeometry(transformed, { kind: 'scale', factor: String(factor) }),
        );
        for (const original of baseline.outputs) {
          const { key, dimension } = original.definition;
          expect(output(rigid, key).result).toEqual(original.result);
          if (original.result.state !== 'resolved') throw new Error(key);
          const resized = output(scaled, key).result;
          expect(resized.state === 'resolved' && resized.value).toBeCloseTo(
            original.result.value * factor ** dimension,
            8,
          );
        }
      }
    },
  );

  it('merges overlaps exactly, omits shared edges and distinguishes enclosed cutout boundaries', () => {
    const parts: CompositePart[] = [
      { shape: 'rectangle', mode: 'add', x: '0', y: '0', width: '6', height: '4' },
      { shape: 'rectangle', mode: 'add', x: '4', y: '1', width: '4', height: '2' },
      { shape: 'square', mode: 'subtract', x: '1', y: '1', width: '1', height: '1' },
    ];
    const geometry = projectGeometry(editGeometry(newGeometry('composite'), { kind: 'parts', parts }));
    expect(output(geometry, 'area').result).toMatchObject({ value: 27 });
    expect(output(geometry, 'perimeter').result).toMatchObject({ value: 24 });
    expect(output(geometry, 'cutout-boundary').result).toMatchObject({ value: 4 });
    const cutout = parts.at(-1);
    if (!cutout) throw new Error('Missing cutout');
    const invalid = projectGeometry(
      editGeometry(newGeometry('composite'), {
        kind: 'parts',
        parts: [...parts, { ...cutout, x: '20' }],
      }),
    );
    expect(output(invalid, 'area').status).toBe('invalid');
    expect(geometryDiagram(geometry, 'perimeter').edgeCount).toBe(8);
  });

  it('distinguishes symbolic schematics from dimensioned grids, nets and repeated triangles', () => {
    const triangle = newGeometry('triangle');
    const symbolic = projectGeometry(change(triangle, { h: 'x' }));
    expect(geometryDiagram(symbolic, 'area').schematic).toBe(true);
    const shown = projectGeometry(
      editGeometry(triangle, { kind: 'derive', illustration: 'triangle-pair' }),
    );
    expect(
      geometryDiagram(shown, 'shape').scene.elements.filter(
        ({ id }) => id === 'geometry-face-0' || id === 'geometry-overlay-0',
      ),
    ).toHaveLength(2);
    expect(geometryDiagram(projectGeometry(newGeometry('rectangle')), 'area').schematic).toBe(false);
    const net = projectGeometry(
      editGeometry(newGeometry('cuboid'), { kind: 'derive', illustration: 'faces' }),
    );
    expect(
      geometryDiagram(net, 'surface').scene.elements.filter((element) => element.kind === 'path'),
    ).toHaveLength(6);
  });
});

describe('geometric rearrangement', () => {
  it('reassembles the actual parallelogram pieces into the area of the enclosing rectangle', () => {
    const state = editGeometry(newGeometry('parallelogram'), {
      kind: 'derive',
      illustration: 'parallelogram-cut',
    });
    const projection = projectGeometry(state);
    const scene = geometryDiagram(projection, 'shape').scene;
    const pieces = scene.elements.flatMap((element) =>
      element.kind === 'path' && element.filled
        ? [element.points.flatMap((point) => (point ? [point] : []))]
        : [],
    );
    const combined = pieces.reduce((total, points) => {
      const twiceArea = points.reduce((sum, point, index) => {
        const next = points[(index + 1) % points.length];
        return next ? sum + point.x * next.y - point.y * next.x : sum;
      }, 0);
      return total + Math.abs(twiceArea) / 2;
    }, 0);
    const vertices = pieces.flat();
    const xs = vertices.map((point) => point.x);
    const ys = vertices.map((point) => point.y);
    const width = Math.max(...xs) - Math.min(...xs);
    const height = Math.max(...ys) - Math.min(...ys);
    expect(pieces).toHaveLength(2);
    expect(combined).toBeCloseTo(width * height, 8);
    expect(projection.derivation.map(format)).toEqual(['A=A_r', 'A_r=bh']);
  });

  it('supports symbolic scale while enforcing each scale factor independently', () => {
    let state = editGeometry(newGeometry('cube'), { kind: 'scale', factor: 'k' });
    expect(output(projectGeometry(state), 'volume').status).toBe('unresolved');
    state = editGeometry(state, { kind: 'assignment', name: 'k', text: '3' });
    expect(output(projectGeometry(state), 'volume').result).toMatchObject({ value: 729, unit: 'cm³' });
    state = editGeometry(state, { kind: 'assignment', name: 'k', text: '-3' });
    expect(output(projectGeometry(state), 'volume').status).toBe('invalid');
    expect(() => editGeometry(state, { kind: 'scale', factor: '0' })).toThrow('positive');
  });
});
