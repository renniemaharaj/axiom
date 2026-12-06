import { describe, expect, it } from 'vitest';
import { projectGeometry } from '../src/lib/engine/geometry/geometry';
import { parseDimensionSource } from '../src/lib/engine/geometry/presentation';
import { newGeometry } from '../src/lib/engine/geometry/state';
import { geometryDiagram } from '../src/lib/engine/geometry/visualization';
import { format } from '../src/lib/engine/mathematics/expression';
import { deserialize } from '../src/lib/stores/storage';
import { required } from '../src/lib/invariant';
import { stepAt } from '../src/lib/workspace/derivations';
import { geometryItem, recordGeometry } from '../src/lib/workspace/geometry';
import { formulaRepresentation, recordGeometryFormula } from '../src/lib/workspace/geometry-formula';
import type { ExpressionItem } from '../src/lib/workspace/project';

const origin = { x: 0, y: 0 };

function state(item: ExpressionItem, step?: string) {
  return required(
    stepAt(required(item.derivation, 'Missing geometry history'), step).geometry,
    'Missing geometry',
  );
}

function measure(item: ExpressionItem, key: string, step?: string) {
  const geometry = projectGeometry(state(item, step));
  const output = required(
    geometry.outputs.find((candidate) => candidate.definition.key === key),
    'Missing output',
  );
  return { geometry, output };
}

describe('embedded geometry expressions', () => {
  it('parses units, rational quantities, powers and functions through the shared parser', () => {
    expect(parseDimensionSource('3/2 m', 'cm')).toEqual({ text: '3/2', unit: 'm' });
    expect(parseDimensionSource('sqrt(x^2+1) mm', 'cm')).toEqual({ text: 'sqrt(x^2+1)', unit: 'mm' });
    expect(parseDimensionSource('2x + 3', 'cm')).toEqual({ text: '2x + 3', unit: 'cm' });
    expect(() => parseDimensionSource('5 cm²', 'cm')).toThrow('unit must match');
    expect(() => parseDimensionSource('x=4', 'cm')).toThrow('algebraic magnitude');
    expect(() => parseDimensionSource('2x +', 'cm')).toThrow();
  });

  it('updates every square side and retains its key through edits and symbol renaming', () => {
    const square = geometryItem('square', 's', origin);
    const revised = recordGeometry(
      square,
      'original',
      { kind: 'dimension-source', key: 's', text: '1/2 m' },
      'edit',
    );
    const renamed = recordGeometry(
      revised,
      'edit',
      { kind: 'rename-dimension', key: 's', name: 'q' },
      'rename',
    );
    const { geometry, output } = measure(renamed, 'area');
    expect(format(required(output.formula, 'Missing area formula'))).toBe('q^2');
    expect(output.result).toMatchObject({ state: 'resolved', value: 2500, unit: 'cm²' });
    expect(Object.keys(state(renamed).dimensions)).toEqual(['s']);
    expect(
      geometryDiagram(geometry, 'shape', -1, undefined, {}).labels.filter((label) => label.key === 's'),
    ).toHaveLength(4);
    expect(state(renamed, 'edit').symbols).toBeUndefined();
    expect(() =>
      recordGeometry(renamed, 'rename', { kind: 'dimension-source', key: 's', text: '-4' }, 'negative'),
    ).toThrow('positive');
  });

  it('checks equivalence and the domain of proposed and rule-driven formula representations', () => {
    const rectangle = geometryItem('rectangle', 'r', origin);
    const { geometry } = measure(rectangle, 'perimeter');
    const change = (key: string, text: string) =>
      recordGeometryFormula(
        rectangle,
        geometry,
        'original',
        key,
        'formula',
        { kind: 'rewrite', text },
        'rewrite',
      );
    expect(() => change('area', 'l+w')).toThrow('changes the formula');
    expect(() => change('area', 'lw(l/l)')).toThrow('domain');
    expect(() => change('area', 'sqrt((lw)^2)')).toThrow('Equivalence could not be established');

    const revised = change('perimeter', 'l+w+l+w');
    const actual = measure(revised, 'perimeter');
    const original = measure(revised, 'perimeter', 'original');
    expect(format(required(actual.output.formula, 'Missing canonical formula'))).toBe('2(l+w)');
    expect(
      format(
        required(
          formulaRepresentation(actual.geometry.state, actual.output, 'formula'),
          'Missing rewrite',
        ),
      ),
    ).toBe('l+w+l+w');
    expect(actual.output.result).toEqual(original.output.result);
    expect(actual.geometry.state.representations?.['formula:perimeter']).toBeDefined();
    expect(original.geometry.state.representations).toBeUndefined();
    const renamed = recordGeometry(
      revised,
      'rewrite',
      { kind: 'rename-dimension', key: 'l', name: 'p' },
      'rename',
    );
    const renamedMeasure = measure(renamed, 'perimeter');
    expect(
      format(
        required(
          formulaRepresentation(renamedMeasure.geometry.state, renamedMeasure.output, 'formula'),
          'Missing renamed representation',
        ),
      ),
    ).toBe('p+w+p+w');

    const fork = recordGeometryFormula(
      revised,
      original.geometry,
      'original',
      'perimeter',
      'formula',
      { kind: 'rewrite', text: '2l+2w' },
      'alternate',
    );
    expect(fork.derivation?.branches?.[1]?.fork).toBe('original');
    const restored = deserialize(
      JSON.stringify({
        version: 1,
        name: 'Geometry',
        items: [{ ...fork, geometryView: { outputs: ['perimeter'], visibility: { shading: false } } }],
        clips: [],
        links: [],
      }),
    );
    expect(restored.items[0]).toMatchObject({
      geometryView: { outputs: ['perimeter'], visibility: { shading: false } },
      derivation: { head: 'alternate' },
    });
  });

  it('replays substitution and expansion as geometry history while keeping formula and units canonical', () => {
    const rectangle = geometryItem('rectangle', 'r', origin);
    const length = recordGeometry(
      rectangle,
      'original',
      { kind: 'dimension-source', key: 'l', text: '2x+3' },
      'length',
    );
    const width = recordGeometry(
      length,
      'length',
      { kind: 'dimension-source', key: 'w', text: 'x' },
      'width',
    );
    const current = measure(width, 'area');
    const substitution = recordGeometryFormula(
      width,
      current.geometry,
      'width',
      'area',
      'formula',
      { kind: 'substitute' },
      'substituted',
    );
    const substituted = measure(substitution, 'area');
    const expression = required(
      formulaRepresentation(substituted.geometry.state, substituted.output, 'result'),
      'Missing result',
    );
    const expanded = recordGeometryFormula(
      substitution,
      substituted.geometry,
      'substituted',
      'area',
      'result',
      { kind: 'rule', request: { rule: 'expand', source: expression.id } },
      'expand',
    );
    const after = measure(expanded, 'area');
    const representation = required(
      formulaRepresentation(after.geometry.state, after.output, 'result'),
      'Missing expansion',
    );
    expect(format(representation)).toMatch(/\+3x/);
    expect(format(required(after.output.formula, 'Missing canonical area'))).toBe('lw');
    expect(after.output.measurement?.unit).toBe('cm²');
    const history = required(expanded.derivation, 'Missing expansion history');
    expect(stepAt(history).conditions[0]).toContain('Required: x>0');
  });

  it('changes composite display units while preserving physical geometry', () => {
    const composite = geometryItem('composite', 'c', origin);
    const translated = recordGeometry(
      composite,
      'original',
      { kind: 'pose', pose: { x: 3, y: -2, angle: 0, reflected: false }, label: 'Translate shape' },
      'translate',
    );
    const converted = recordGeometry(
      translated,
      'translate',
      { kind: 'base-unit', unit: 'mm' },
      'convert',
    );
    expect(state(converted).pose).toMatchObject({ x: 30, y: -20 });
    expect(measure(converted, 'area').output.result).toMatchObject({ value: 2800, unit: 'mm²' });
    expect(measure(converted, 'perimeter').output.result).toMatchObject({ value: 240, unit: 'mm' });
    expect(projectGeometry(newGeometry('composite')).composite?.edges).toHaveLength(
      measure(converted, 'area').geometry.composite?.edges.length ?? 0,
    );
  });
});
