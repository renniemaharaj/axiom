import { describe, expect, it } from 'vitest';
import { projectGeometry, type GeometryProjection } from '../src/lib/engine/geometry/geometry';
import { geometryInputFields } from '../src/lib/engine/geometry/presentation';
import { measurementRelationship } from '../src/lib/engine/geometry/triangle-summary';
import { geometryDiagram, geometryDisplayValue } from '../src/lib/engine/geometry/visualization';
import { editGeometry, newGeometry } from '../src/lib/engine/geometry/state';
import { type TriangleSettings } from '../src/lib/engine/geometry/triangle-model';
import { evaluateValue, emptyScope } from '../src/lib/engine/mathematics/evaluation';
import { graphSampler } from '../src/lib/engine/mathematics/graph';
import { format, parse } from '../src/lib/engine/mathematics/expression';
import { previewRule } from '../src/lib/engine/transformations/registry';
import { geometryItem, recordGeometry } from '../src/lib/workspace/geometry';
import { geometryInput, geometryOutput, vacantInput } from '../src/lib/workspace/signals';
import { connectWorkspace } from '../src/lib/workspace/connections';
import { workspaceScene, type ExpressionItem, type Project } from '../src/lib/workspace/project';
import { required } from '../src/lib/invariant';
import { deserialize } from '../src/lib/stores/storage';
import { playbackPlan, samplePlayback } from '../src/lib/workspace/timeline';

function triangle(entries: Record<string, string>, settings?: Partial<TriangleSettings>) {
  let state = newGeometry('triangle');
  for (const key of Object.keys(state.dimensions)) {
    state = editGeometry(state, { kind: 'dimension-source', key, text: entries[key] ?? '' });
  }
  if (settings) state = editGeometry(state, { kind: 'triangle', settings, label: 'Triangle settings' });
  return projectGeometry(state);
}

function measurement(geometry: GeometryProjection, key: string) {
  return required(geometry.dimensions.get(key), 'Missing triangle measurement ' + key);
}

function output(geometry: GeometryProjection, key: string) {
  return required(
    geometry.outputs.find(({ definition }) => definition.key === key),
    'Missing output ' + key,
  );
}

describe('bidirectional triangle geometry', () => {
  it('derives exact equilateral measurements and Pythagorean steps on demand', () => {
    const entries = { a: '6', b: '6', c: '6' };
    const geometry = triangle(entries);
    const height = measurement(geometry, 'h');
    expect(height.measurementState).toBe('derived');
    expect(format(required(geometryDisplayValue(height), 'Missing height'))).toBe('3*sqrt(3)');
    expect(format(required(geometryDisplayValue(output(geometry, 'area')), 'Missing area'))).toBe(
      '9*sqrt(3)',
    );
    expect(output(geometry, 'perimeter').result).toMatchObject({ value: 18 });
    expect(geometry.triangle?.inferred).toEqual(['equilateral', 'isosceles', 'acute']);
    expect(geometry.derivation).toEqual([]);
    expect(triangle(entries, { explore: 'altitude' }).derivation.map((line) => format(line))).toEqual([
      'h^2+3^2=6^2',
      'h^2=36-9',
      'h^2=27',
      'h=3*sqrt(3)',
    ]);
  });

  it('replaces untouched starter measurements with a live classification preview', () => {
    const item = geometryItem('triangle', 'triangle', { x: 0, y: 0 });
    const change = (item: ExpressionItem, classification: 'obtuse' | 'right', id: string) =>
      recordGeometry(
        item,
        required(item.derivation, 'Missing history').head,
        {
          kind: 'triangle',
          settings: { classification },
          label: 'Change classification',
        },
        id,
      );
    const preview = (item: ExpressionItem) => {
      const state = required(item.derivation?.steps.at(-1)?.geometry, 'Missing geometry');
      return projectGeometry(state);
    };
    const obtuse = change(item, 'obtuse', 'obtuse');
    expect(preview(obtuse).triangle?.status).toBe('underdetermined');
    expect(measurement(preview(obtuse), 'a').measurementState).toBe('unspecified');
    const shown = geometryDiagram(preview(obtuse), 'shape');
    expect(shown.schematic).toBe(true);
    expect(
      shown.scene.elements.filter((element) => element.kind === 'line' && element.dashed),
    ).toHaveLength(2);

    const side = recordGeometry(
      item,
      'original',
      { kind: 'dimension-source', key: 'a', text: '7' },
      'side',
    );
    const right = preview(change(side, 'right', 'right'));
    expect(measurement(right, 'a').result).toMatchObject({ value: 7 });
    expect(measurement(right, 'C').result).toMatchObject({ value: 90 });
    expect(
      geometryDiagram(right, 'shape').scene.elements.some(({ label }) => label === 'Right angle C'),
    ).toBe(true);
  });

  it('uses the right-angle constraint to find any missing side', () => {
    for (const [entries, missing, expected] of [
      [{ a: '3', b: '4' }, 'c', 5],
      [{ a: '3', c: '5' }, 'b', 4],
      [{ b: '4', c: '5' }, 'a', 3],
    ] as const) {
      const geometry = triangle(entries, { classification: 'right' });
      expect(measurement(geometry, missing)).toMatchObject({
        result: { value: expected },
        relationship: 'pythagoras',
      });
      expect(output(geometry, 'area').result).toMatchObject({ value: 6 });
      expect(output(geometry, 'perimeter').result).toMatchObject({ value: 12 });
    }
  });

  it('finds remaining lengths from a hypotenuse and an acute angle', () => {
    const geometry = triangle({ c: '10', A: '30°' }, { classification: 'right' });
    expect(measurement(geometry, 'a').result).toMatchObject({ value: 5 });
    const adjacent = measurement(geometry, 'b').result;
    expect(adjacent.state === 'resolved' && adjacent.value).toBeCloseTo(5 * Math.sqrt(3));
    expect(measurement(geometry, 'B').result).toMatchObject({ value: 60, unit: 'deg' });
  });

  it('keeps base, height and area sufficient for one another while leaving the other sides unspecified', () => {
    const withHeight = triangle({ b: '8', h: '5' });
    expect(output(withHeight, 'area').result).toMatchObject({ value: 20 });
    expect(measurement(withHeight, 'a').measurementState).toBe('unspecified');
    expect(withHeight.triangle?.status).toBe('partial');
    expect(measurement(triangle({ b: '8', K: '20' }), 'h').result).toMatchObject({ value: 5 });
    expect(measurement(triangle({ h: '5', K: '20' }), 'b').result).toMatchObject({ value: 8 });
  });

  it('records the shortest relationships for a right triangle with a leg as its base', () => {
    const geometry = triangle({ b: '3', h: '4' }, { classification: 'right' });
    expect(measurement(geometry, 'C').measurementState).toBe('classification');
    expect(output(geometry, 'area').result).toMatchObject({ value: 6, unit: '1' });
    expect(output(geometry, 'perimeter').result).toMatchObject({ value: 12, unit: '1' });

    const a = measurementRelationship('a', measurement(geometry, 'a'), geometry, {});
    const A = measurementRelationship('A', measurement(geometry, 'A'), geometry, {});
    const B = measurementRelationship('B', measurement(geometry, 'B'), geometry, {});
    expect(format(a.formula)).toBe('a=h');
    expect(format(A.formula)).toBe('A=arctan(h/b)');
    expect(format(B.formula)).toBe('B=90°-A');
    expect(A.approximate).toBe(true);
    expect(format(required(A.value, 'Missing reference angle'))).toBe('53.13');
    expect(format(required(output(geometry, 'area').formula, 'Missing area formula'))).toBe('b*h/2');
  });

  it('inherits a physical input unit and converts other measurements into that base', () => {
    const { state } = triangle({ h: '400 cm' }, { classification: 'right' });
    const magnitude = parse('3');
    const length = {
      status: 'valid' as const,
      result: evaluateValue(magnitude),
      measurement: { magnitude, unit: 'm' as const },
      conditions: [],
    };
    const geometry = projectGeometry(state, new Map([['b', length]]));
    expect(geometry.measurementBase).toBe('m');
    expect(measurement(geometry, 'h').result).toMatchObject({ value: 4, unit: 'm' });
    expect(output(geometry, 'area').result).toMatchObject({ value: 6, unit: 'm²' });
    expect(output(geometry, 'perimeter').result).toMatchObject({ value: 12, unit: 'm' });
  });

  it('applies a configured parameter unit to a unitless wire', () => {
    const { state } = triangle({ h: '4' }, { classification: 'right' });
    const configured = editGeometry(state, { kind: 'unit', key: 'b', unit: 'm' });
    const magnitude = parse('3');
    const length = {
      status: 'valid' as const,
      result: evaluateValue(magnitude),
      measurement: { magnitude, unit: '1' as const },
      conditions: [],
    };
    const geometry = projectGeometry(configured, new Map([['b', length]]));
    expect(output(geometry, 'area').result).toMatchObject({ value: 6, unit: 'm²' });
  });

  it('keeps a unit override local to the chosen output on a unitless triangle', () => {
    const { state } = triangle({ b: '3', h: '4' }, { classification: 'right' });
    const geometry = projectGeometry(
      editGeometry(state, { kind: 'output-unit', key: 'area', unit: 'm²' }),
    );
    expect(output(geometry, 'area').result).toMatchObject({ value: 6, unit: 'm²' });
    expect(output(geometry, 'perimeter').result).toMatchObject({ value: 12, unit: '1' });
  });

  it.each([
    [{ b: '3', h: '4' }, { classification: 'right' }, false, false],
    [{ a: '5', b: '6', c: '5' }, { classification: 'acute' }, true, false],
    [{ a: '9', b: '7', c: '4' }, { classification: 'obtuse', reference: 'C' }, true, true],
    [{ a: '3', b: '4', c: '5' }, { classification: 'right', base: 'c' }, true, false],
  ] satisfies [Record<string, string>, Partial<TriangleSettings>, boolean, boolean][])(
    'places extensions and height guides for %j with %j',
    (entries, settings, altitude, extension) => {
      const geometry = triangle(entries, settings);
      const diagram = geometryDiagram(
        geometry,
        'shape',
        -1,
        undefined,
        {},
        { width: 360, height: 320, visualScale: 1 },
      );
      const elements = new Map(diagram.scene.elements.map((element) => [element.id, element]));
      expect(geometry.triangle?.status).toBe('determined');
      expect(elements.has('geometry-guide-h')).toBe(altitude);
      expect(elements.has('geometry-guide-altitude-extension')).toBe(extension);
      const base = geometry.triangle?.settings.base;
      const edge = elements.get('geometry-edge-' + base);
      const line = elements.get('dimension-' + base + '-line');
      expect(edge?.kind).toBe('line');
      expect(line?.kind).toBe('line');
      if (edge?.kind === 'line' && line?.kind === 'line') {
        expect(
          (edge.x2 - edge.x) * (line.y2 - line.y) - (edge.y2 - edge.y) * (line.x2 - line.x),
        ).toBeCloseTo(0);
      }
      expect(elements.has('dimension-' + base + '-extension-start')).toBe(true);
      expect(geometryInputFields(geometry, new Set(['b'])).map(({ key }) => key)).toEqual(['b']);
      expect(geometryInputFields(geometry, new Set<string>(), { showAllInputs: true })).toHaveLength(9);
    },
  );

  it('handles SAS, ASA, and perimeter with enough angles', () => {
    expect(measurement(triangle({ a: '6', b: '6', C: '60' }), 'c').result).toMatchObject({ value: 6 });
    expect(measurement(triangle({ a: '6', A: '60', B: '60' }), 'c').result).toMatchObject({ value: 6 });
    const scaled = measurement(triangle({ P: '18', A: '60', B: '60' }), 'c').result;
    expect(scaled.state === 'resolved' && scaled.value).toBeCloseTo(6);
    expect(measurement(triangle({ a: '5', b: '5', P: '16' }), 'c').result).toMatchObject({ value: 6 });
  });

  it('supports isosceles and equilateral constraints with minimal measurements', () => {
    const equilateral = triangle({ P: '18' }, { classification: 'equilateral' });
    expect(measurement(equilateral, 'a').result).toMatchObject({ value: 6 });
    const isosceles = triangle({ b: '6', h: '4' }, { classification: 'isosceles' });
    expect(measurement(isosceles, 'a').result).toMatchObject({ value: 5 });
    expect(measurement(isosceles, 'c').result).toMatchObject({ value: 5 });
  });

  it('uses the altitude bisector for isosceles angles and combines exact radical lengths', () => {
    const geometry = triangle({ b: '3', h: '4' }, { classification: 'isosceles' });
    const A = measurement(geometry, 'A');
    const C = measurement(geometry, 'C');
    const B = measurement(geometry, 'B');
    expect(geometry.triangle?.inferred).toEqual(['isosceles', 'acute']);
    expect(format(measurementRelationship('A', A, geometry, {}).formula)).toBe('A=arctan(2h/b)');
    expect(A.result.state === 'resolved' && A.result.value).toBeCloseTo(69.44395478);
    expect(C.result).toEqual(A.result);
    expect(B.result.state === 'resolved' && B.result.value).toBeCloseTo(41.11209044);
    const perimeter = output(geometry, 'perimeter');
    expect(perimeter.result).toMatchObject({ symbolicExact: '3+sqrt(73)' });
    expect(format(required(geometryDisplayValue(perimeter), 'Missing perimeter'))).toBe('3+sqrt(73)');
  });

  it('reports an incompatible equilateral altitude without publishing repaired measurements', () => {
    const geometry = triangle({ b: '3', h: '4' }, { classification: 'equilateral' });
    expect(geometry.triangle).toMatchObject({ status: 'contradictory', outputsBlocked: true });
    const conflict = measurement(geometry, 'h').result;
    expect(conflict.state).toBe('undefined');
    expect('reason' in conflict && conflict.reason).toMatch(
      /Expected h = .*sqrt\(3\).*h=b\*sqrt\(3\)\/2/,
    );
    expect(output(geometry, 'area').status).toBe('invalid');
    expect(output(geometry, 'perimeter').status).toBe('invalid');
    expect(geometryDiagram(geometry, 'shape').schematic).toBe(true);
  });

  it('solves ASA and AAS with exact special angles and distinguishes scalene constraints', () => {
    const asa = triangle({ c: '10', A: '30', B: '60' }, { classification: 'scalene' });
    const aas = triangle({ a: '5', A: '30', B: '60' }, { classification: 'scalene' });
    for (const geometry of [asa, aas]) {
      expect(geometry.triangle).toMatchObject({ status: 'determined', inferred: ['scalene', 'right'] });
      expect(measurement(geometry, 'a').result).toMatchObject({ value: 5 });
      expect(measurement(geometry, 'c').result).toMatchObject({ value: 10 });
    }
    expect(
      triangle({ a: '4', b: '4', c: '5' }, { classification: 'scalene' }).triangle
        ?.classificationConflict,
    ).toBe(true);
  });

  it('shows exact radians while keeping the angle used for solving in degrees', () => {
    const geometry = triangle({ b: '3', h: '4' }, { classification: 'right' });
    const angle = measurement(geometry, 'C');
    const rendered = measurementRelationship('C', angle, geometry, { angleUnit: 'rad' });
    expect(rendered.unit).toBe('rad');
    expect(rendered.approximate).toBe(false);
    expect(format(required(rendered.value, 'Missing angle'))).toMatch(/π/);
    expect(angle.result).toMatchObject({ value: 90, unit: 'deg' });
    expect(
      measurementRelationship('A', measurement(geometry, 'A'), geometry, { angleUnit: 'rad' })
        .approximate,
    ).toBe(true);
  });

  it('keeps an SSA tangency single and rejects ratios outside the true inverse domain', () => {
    const tangency = triangle({ b: '10', a: '10sin(31°)', A: '31°' });
    expect(tangency.triangle?.status).toBe('determined');
    expect(tangency.triangle?.alternatives).toHaveLength(0);
    expect(measurement(tangency, 'B').result).toMatchObject({ value: 90 });
    expect(evaluateValue(parse('arcsin(1.0000000000000002)')).state).toBe('undefined');
    expect(triangle({ a: '1', b: '1', c: '2' }).triangle?.status).toBe('impossible');
  });

  it.each(['elevation', 'depression'] as const)(
    'solves a measured %s with a specified vertical foot',
    (mode) => {
      const geometry = triangle(
        { b: '10' },
        { survey: { mode, observed: '((π/6) rad)', verticalFoot: true, observer: 'A' } },
      );
      expect(geometry.triangle?.status).toBe('determined');
      expect(
        geometry.triangle?.surveyMeasurements.find(({ key }) => key === 'survey-incline')?.result,
      ).toMatchObject({ value: 30, unit: 'deg' });
      expect(
        geometry.triangle?.surveyMeasurements.find(({ key }) => key === 'survey-horizontal')?.result
          .value,
      ).toBeCloseTo(10);
      expect(
        geometry.triangle?.surveyMeasurements.find(({ key }) => key === 'survey-vertical')?.result.value,
      ).toBeCloseTo(10 / Math.sqrt(3));
      const diagram = geometryDiagram(geometry, 'shape', -1, undefined, {});
      const observer = diagram.scene.elements.find(({ id }) => id === 'triangle-corner-A');
      const target = diagram.scene.elements.find(({ id }) => id === 'triangle-corner-B');
      if (observer?.kind !== 'circle' || target?.kind !== 'circle')
        throw new Error('Missing survey vertices');
      expect(target.y < observer.y).toBe(mode === 'elevation');
    },
  );

  it('wraps a clockwise bearing across north and carries its included turn into the solver', () => {
    const survey = {
      mode: 'bearing' as const,
      observer: 'A' as const,
      against: 'C' as const,
      bearing: '350°',
      observed: '20°',
    };
    const geometry = triangle({ b: '5', c: '7' }, { survey });
    expect(geometry.triangle?.status).toBe('determined');
    expect(measurement(geometry, 'A').result).toMatchObject({ value: 30, unit: 'deg' });
    expect(geometry.triangle?.surveyMeasurements[0]?.result).toMatchObject({ value: 20, unit: 'deg' });
    expect(output(geometry, 'area')).toMatchObject({
      relationship: 'trig-area',
      result: { value: 8.75 },
    });
    expect(
      geometryDiagram(geometry, 'shape', -1, undefined, {}).scene.elements.some(
        ({ id }) => id === 'survey-bearing-arc',
      ),
    ).toBe(true);
    expect(() => triangle({}, { survey: { ...survey, clockwise: false } })).toThrow(
      'selected bearing turn',
    );
    expect(() => triangle({}, { survey: { ...survey, bearing: '360°' } })).toThrow('reference bearing');
  });

  it('resolves right and isosceles perimeter measurements without requiring a second side', () => {
    const right = triangle({ a: '3', P: '12' }, { classification: 'right' });
    expect(measurement(right, 'b').result).toMatchObject({ value: 4 });
    expect(measurement(right, 'c').result).toMatchObject({ value: 5 });
    const isosceles = triangle({ b: '6', P: '16' }, { classification: 'isosceles' });
    expect(measurement(isosceles, 'a').result).toMatchObject({ value: 5 });
    expect(measurement(isosceles, 'c').result).toMatchObject({ value: 5 });
    const two = triangle({ c: '5', P: '12' }, { classification: 'right' });
    expect(two.triangle?.alternatives).toHaveLength(2);
    const fromHeight = triangle({ b: '4', P: '12', h: '3' });
    expect(fromHeight.triangle?.alternatives).toHaveLength(2);
  });

  it('projects the altitude outside an obtuse triangle without changing side identities', () => {
    const geometry = triangle({ a: '5', b: '4', c: '2' }, { base: 'a' });
    expect(geometry.triangle?.inferred).toContain('obtuse');
    expect(geometryDiagram(geometry, 'shape').schematic).toBe(false);
    const external = triangle({ a: '5', b: '4', c: '2' }, { base: 'b' });
    const scene = geometryDiagram(external, 'shape').scene;
    expect(scene.elements.filter((element) => element.kind === 'line' && element.dashed)).toHaveLength(
      2,
    );
    expect(measurement(external, 'a').result).toMatchObject({ value: 5 });
  });

  it('reports zero, one and two SSA solutions and respects explicit selection', () => {
    expect(triangle({ a: '3', b: '10', A: '30' }).triangle?.status).toBe('impossible');
    expect(triangle({ a: '5', b: '10', A: '30' }).triangle?.status).toBe('determined');
    const entries = { a: '7', b: '10', A: '30' };
    const ambiguous = triangle(entries);
    expect(ambiguous.triangle?.status).toBe('ambiguous');
    expect(ambiguous.triangle?.alternatives).toHaveLength(2);
    expect(measurement(ambiguous, 'c').measurementState).toBe('unspecified');
    expect(triangle(entries, { solution: 1 }).triangle?.status).toBe('determined');
  });

  it('keeps independent area and perimeter available during a height conflict', () => {
    const geometry = triangle({ a: '6', b: '6', c: '6', h: '6' });
    expect(geometry.triangle?.status).toBe('contradictory');
    expect(measurement(geometry, 'h')).toMatchObject({
      measurementState: 'conflicting',
      measurement: { magnitude: { value: '6' } },
    });
    expect(output(geometry, 'area')).toMatchObject({
      status: 'valid',
      relationship: 'heron',
      dependencies: ['a', 'b', 'c'],
    });
    expect(geometry.triangle?.areaFormulas[0]).toMatchObject({ status: 'conflicting' });
    expect(output(geometry, 'perimeter').result).toMatchObject({ value: 18 });
    expect(triangle({ a: '1', b: '2', c: '3' }).triangle?.status).toBe('impossible');
    const conflictingAngles = triangle({ A: '70', B: '75', C: '45' });
    expect(conflictingAngles.triangle?.status).toBe('contradictory');
    expect(measurement(conflictingAngles, 'C').measurementState).toBe('conflicting');
  });
});

describe('shared trigonometry', () => {
  it('evaluates angle units, exact special angles, nested functions and domains', () => {
    const degreeMode = { ...emptyScope, angleMode: 'deg' as const };
    expect(evaluateValue(parse('sin(30)'), degreeMode)).toMatchObject({ value: 0.5 });
    expect(evaluateValue(parse('sin(30 deg)'))).toMatchObject({ value: 0.5 });
    expect(evaluateValue(parse('arcsin(1/2)°'))).toMatchObject({ value: 30, unit: 'deg' });
    const small = evaluateValue(parse('sin(0.00000000000001°)'));
    expect(small.state === 'resolved' && small.value).toBeGreaterThan(0);
    expect(evaluateValue(parse('sin(π/6)'))).toMatchObject({ value: 0.5 });
    expect(evaluateValue(parse('cos((π/4) rad)'))).toMatchObject({ symbolicExact: 'sqrt(2)/2' });
    expect(evaluateValue(parse('sin(arcsin(1/2))'))).toMatchObject({ value: 0.5 });
    expect(evaluateValue(parse('arccos(1/2)'), degreeMode)).toMatchObject({ value: 60, unit: 'deg' });
    expect(evaluateValue(parse('tan(90°)'))).toMatchObject({ state: 'undefined' });
    expect(evaluateValue(parse('arccos(5/4)'))).toMatchObject({ state: 'undefined' });
  });

  it('uses the shared graph sampler and rearranges under a principal interval', () => {
    const sampler = graphSampler(parse('y=sin(x)'), [], emptyScope, {});
    expect(sampler.sample(Math.PI / 2)).toBe(1);
    const degreeSampler = graphSampler(parse('y=cos(x)'), [], { ...emptyScope, angleMode: 'deg' }, {});
    expect(degreeSampler.sample(60)).toBe(0.5);
    const root = parse('sin(A°)=1/2');
    const change = previewRule(root, { rule: 'inverse-trigonometry', source: root.id });
    expect(change.proof).toBe('conditional');
    expect(change.conditions).toHaveLength(2);
    expect(format(change.after)).toContain('arcsin');
    const implicit = parse('sin(A)=1/2');
    const inverted = previewRule(implicit, { rule: 'inverse-trigonometry', source: implicit.id });
    expect(evaluateValue(inverted.after, { ...emptyScope, angleMode: 'deg' })).toMatchObject({
      value: 30,
    });
    const radian = evaluateValue(inverted.after);
    expect(radian.state === 'resolved' && radian.value).toBeCloseTo(Math.PI / 6);
  });
});

describe('triangle workspace integration', () => {
  it('invalidates and restores a chain through two triangles and an expression', () => {
    const position = { x: 0, y: 0 };
    const start = geometryItem('triangle', 'source', position);
    const classified = recordGeometry(
      start,
      'original',
      { kind: 'triangle', settings: { classification: 'equilateral' }, label: 'Equilateral' },
      'equilateral',
    );
    const source = recordGeometry(
      classified,
      'equilateral',
      { kind: 'dimension-source', key: 'b', text: '3' },
      'base',
    );
    const height: ExpressionItem = {
      id: 'height',
      name: 'Height',
      kind: 'expression',
      position,
      expressions: [parse('h=4')],
    };
    const multiply: ExpressionItem = {
      id: 'multiply',
      name: 'Double area',
      kind: 'expression',
      position,
      expressions: [parse('x=2K')],
    };
    const original = geometryItem('triangle', 'destination', position);
    const blank = recordGeometry(original, 'original', { kind: 'triangle-clear' }, 'clear');
    const destination = recordGeometry(
      blank,
      'clear',
      { kind: 'dimension-source', key: 'b', text: '3' },
      'base',
    );
    const project: Project = {
      version: 1,
      name: 'Survey chain',
      items: [source, height, multiply, destination],
      clips: [],
      links: [
        {
          id: 'height-in',
          source: height.id,
          target: source.id,
          sourceHandle: 'structure',
          targetHandle: 'input:height',
        },
        {
          id: 'double',
          source: source.id,
          target: multiply.id,
          sourceHandle: geometryOutput('area'),
          targetHandle: 'input:area',
        },
        {
          id: 'transfer',
          source: multiply.id,
          target: destination.id,
          sourceHandle: 'branch:main',
          targetHandle: geometryInput('K'),
        },
      ],
    };
    const blocked = workspaceScene(project, 0, [], 'committed');
    expect(blocked[0]?.inputs?.[0]?.state).toBe('conflicting');
    expect(blocked[2]?.signal?.result.state).toBe('undefined');
    expect(blocked[3]?.geometry?.outputs[0]?.status).toBe('invalid');

    const repaired = {
      ...project,
      items: [source, { ...height, expressions: [parse('h=3sqrt(3)/2')] }, multiply, destination],
    };
    const restored = workspaceScene(deserialize(JSON.stringify(repaired)), 0, [], 'committed');
    const result = restored[3]?.geometry?.dimensions.get('h')?.result;
    expect(restored[0]?.inputs?.[0]?.state).toBe('active');
    expect(result?.state === 'resolved' && result.value).toBeCloseTo(3 * Math.sqrt(3));
    expect(deserialize(JSON.stringify(repaired)).links).toEqual(project.links);
  });

  it('uses a named geometry output as a general triangle parameter across reloads', () => {
    const position = { x: 0, y: 0 };
    const source = geometryItem('triangle', 'source', position);
    const original = geometryItem('triangle', 'receiver', position);
    const blank = recordGeometry(original, 'original', { kind: 'triangle-clear' }, 'clear');
    const receiver = recordGeometry(
      blank,
      'clear',
      { kind: 'dimension-source', key: 'b', text: '3' },
      'base',
    );
    const project: Project = {
      version: 1,
      name: 'Triangle',
      items: [source, receiver],
      clips: [],
      links: [],
    };
    let nextId = 0;
    const connected = connectWorkspace(
      project,
      {
        source: source.id,
        sourceHandle: geometryOutput('area'),
        target: receiver.id,
        targetHandle: vacantInput(receiver),
      },
      () => 'wire-' + ++nextId,
    );
    const saved = deserialize(JSON.stringify(connected));
    const target = workspaceScene(saved, 0, [], 'committed')[1];
    const geometry = required(target?.geometry, 'Missing receiving triangle');
    expect(measurement(geometry, 'K')).toMatchObject({
      measurementState: 'connected',
      result: { value: 6 },
    });
    expect(measurement(geometry, 'h').result).toMatchObject({ value: 4 });
    expect(geometry.triangle?.status).toBe('partial');
    expect(saved.links).toEqual(connected.links);
  });

  it('resolves renamed parameters and exposes conflicts between general input wires', () => {
    const position = { x: 0, y: 0 };
    const triangle = geometryItem('triangle', 'triangle', position);
    const renamed = recordGeometry(
      triangle,
      'original',
      { kind: 'rename-dimension', key: 'b', name: 'q' },
      'rename',
    );
    const sources: ExpressionItem[] = ['q=4', 'q=5'].map((expression, index) => ({
      id: 'source-' + index,
      kind: 'expression',
      name: expression,
      position,
      expressions: [parse(expression)],
    }));
    let project: Project = {
      version: 1,
      name: 'Triangle',
      items: [renamed, ...sources],
      clips: [],
      links: [],
    };
    for (const source of sources) {
      const target = required(project.items[0], 'Missing triangle');
      let nextId = 0;
      project = connectWorkspace(
        project,
        {
          source: source.id,
          sourceHandle: 'structure',
          target: target.id,
          targetHandle: vacantInput(target),
        },
        () => source.id + '-link-' + ++nextId,
      );
    }
    const resolved = workspaceScene(
      { ...project, links: project.links.slice(0, 1) },
      0,
      [],
      'committed',
    );
    expect(resolved[0]?.geometry?.dimensions.get('b')).toMatchObject({
      measurementState: 'connected',
      result: { value: 4 },
    });
    const conflicted = workspaceScene(project, 0, [], 'committed');
    expect(conflicted[0]?.geometry?.dimensions.get('b')).toMatchObject({
      measurementState: 'conflicting',
    });
    expect(conflicted[0]?.inputs?.map(({ state }) => state)).toEqual(['conflicting', 'conflicting']);
  });

  it.each([
    ['c', 'c^2=a^2+b^2-2*a*b*cos(C)', { a: '3', b: '4', C: '90' }, 5],
    ['b', 'b=sqrt(a^2+c^2-2*a*c*cos(B°))', { a: '3', c: '5', B: 'arccos(3/5)°' }, 4],
    ['a', 'a^2=b^2+c^2-2*b*c*cos(A°)', { b: '6', c: '6', A: '60' }, 6],
  ])(
    'resolves a connected equation for side %s using local measurements',
    (key, equation, entries, expected) => {
      const position = { x: 0, y: 0 };
      const original = geometryItem('triangle', 'triangle', position);
      const blank = recordGeometry(original, 'original', { kind: 'triangle-clear' }, 'clear');
      const item = Object.entries(entries).reduce(
        (item, [key, text]) =>
          recordGeometry(
            item,
            required(item.derivation, 'Missing history').head,
            { kind: 'dimension-source', key, text },
            key,
          ),
        blank,
      );
      const source: ExpressionItem = {
        kind: 'expression',
        id: 'equation',
        name: 'Side equation',
        position,
        expressions: [parse(equation)],
      };
      const project: Project = {
        version: 1,
        name: 'Triangle',
        items: [item, source],
        links: [],
        clips: [],
      };
      const connected = connectWorkspace(
        project,
        {
          source: source.id,
          target: item.id,
          sourceHandle: 'branch:main',
          targetHandle: vacantInput(item),
        },
        () => 'link',
      );
      expect(connected.links[0]?.targetHandle).toBe(vacantInput(item));
      const geometry = required(
        workspaceScene(connected, 0, [], 'committed')[0]?.geometry,
        'Missing geometry',
      );
      const reading = measurement(geometry, key);
      expect(reading.measurementState).toBe('connected');
      expect(reading.result.state === 'resolved' && reading.result.value).toBeCloseTo(expected);
      expect(format(required(reading.equation, 'Missing solution equation'))).toBe(
        format(parse(equation)),
      );
    },
  );

  it('exposes all three cosine-rule equations and records the actual solving equation', () => {
    const geometry = triangle({ a: '7', b: '9', C: '60' }, { explore: 'cosine' });
    expect(geometry.derivation.slice(0, 3).map((formula) => format(formula))).toEqual([
      'a^2=b^2+c^2-2bccos(A°)',
      'b^2=a^2+c^2-2accos(B°)',
      'c^2=a^2+b^2-2abcos(C°)',
    ]);
    expect(format(required(measurement(geometry, 'c').equation, 'Missing cosine formula'))).toBe(
      'c=sqrt(a^2+b^2-2abcos(C°))',
    );
  });

  it('updates connected dimensions, retains angle units, and replays saved constraints', () => {
    const position = { x: 0, y: 0 };
    const item = geometryItem('triangle', 'triangle', position);
    const initial = recordGeometry(
      item,
      'original',
      { kind: 'dimension-source', key: 'a', text: '' },
      'clear-a',
    );
    const edited = recordGeometry(
      initial,
      'clear-a',
      { kind: 'dimension-source', key: 'c', text: '' },
      'clear-c',
    );
    const authored = recordGeometry(
      edited,
      'clear-c',
      { kind: 'dimension-source', key: 'b', text: '4' },
      'author-b',
    );
    const right = recordGeometry(
      authored,
      'author-b',
      {
        kind: 'triangle',
        settings: { classification: 'right', rightAngle: 'C' },
        label: 'Set right angle',
      },
      'right',
    );
    const length: ExpressionItem = {
      kind: 'expression',
      id: 'length',
      name: 'Length',
      position,
      expressions: [parse('3')],
    };
    const trig: ExpressionItem = {
      kind: 'expression',
      id: 'trig',
      name: 'Sine',
      position,
      expressions: [parse('sin(A)')],
    };
    let project: Project = {
      version: 1,
      items: [right, length, trig, geometryItem('square', 'square', position)],
      links: [],
      clips: [],
      name: 'Triangle',
    };
    project = connectWorkspace(
      project,
      {
        source: 'length',
        target: 'triangle',
        sourceHandle: 'branch:main',
        targetHandle: geometryInput('a'),
      },
      () => 'length-link',
    );
    project = connectWorkspace(
      project,
      {
        source: 'triangle',
        target: 'trig',
        sourceHandle: geometryOutput('A'),
        targetHandle: vacantInput(trig),
      },
      () => 'angle-link',
    );
    project = connectWorkspace(
      project,
      {
        source: 'trig',
        target: 'square',
        sourceHandle: 'branch:main',
        targetHandle: geometryInput('s'),
      },
      () => 'sine-link',
    );
    const saved = deserialize(JSON.stringify(project));
    function visuals(project: Project) {
      return workspaceScene(project, 0, [], 'committed');
    }
    const geometry = required(visuals(saved)[0]?.geometry, 'Missing geometry');
    expect(measurement(geometry, 'a').measurementState).toBe('connected');
    expect(measurement(geometry, 'c').result).toMatchObject({ value: 5 });
    const sine = visuals(saved)[2]?.signal?.result;
    expect(sine?.state === 'resolved' && sine.value).toBeCloseTo(3 / 5);
    const square = required(visuals(saved)[3]?.geometry, 'Missing receiving geometry');
    const area = output(square, 'area').result;
    expect(area.state === 'resolved' && area.value).toBeCloseTo(9 / 25);
    const updated = { ...saved, items: [right, { ...length, expressions: [parse('8')] }, trig] };
    const after = required(visuals(updated)[0]?.geometry, 'Missing updated geometry');
    const hypotenuse = measurement(after, 'c').result;
    expect(hypotenuse.state === 'resolved' && hypotenuse.value).toBeCloseTo(Math.sqrt(80));

    const plan = playbackPlan(saved, { mode: 'sequential', duration: 1 });
    const first = samplePlayback(plan, 0);
    expect(
      workspaceScene(saved, 0, [], 'committed', first.samples, {}, first.displayed)[0]?.geometry
        ?.triangle?.settings.classification,
    ).toBe('general');
    const end = samplePlayback(plan, plan.duration);
    expect(
      workspaceScene(saved, plan.duration, [], 'committed', end.samples, {}, end.displayed)[0]?.geometry
        ?.triangle?.settings.classification,
    ).toBe('right');
  });
});
