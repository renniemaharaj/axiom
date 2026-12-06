import { evaluateValue } from '../src/lib/engine/mathematics/evaluation';
import { required } from '../src/lib/invariant';
import { describe, expect, it } from 'vitest';
import { animationFrame, planAnimation } from '../src/lib/engine/animation/animation';
import { layoutNotation } from '../src/lib/engine/layout/notation';
import {
  exact,
  format,
  parse,
  registerOperator,
  walk,
  type Expr,
} from '../src/lib/engine/mathematics/expression';
import { solveEquation } from '../src/lib/engine/mathematics/solve';
import { rectangleDimensions, spatialScene } from '../src/lib/engine/spatial/spatial';
import { applyOperation, invert, rewrite, verify } from '../src/lib/engine/transformations/transform';
import { deserialize } from '../src/lib/stores/storage';
import { appendChanges, demoProject, workspaceScene } from '../src/lib/workspace/project';
import { collectionIds, playbackPlan } from '../src/lib/workspace/timeline';

function numeric(expression: Expr): number {
  const result = evaluateValue(expression);
  if (result.state !== 'resolved') throw new Error('Expected a resolved number.');
  return result.value;
}

describe('structured arithmetic', () => {
  it.each([
    ['0.1+0.2', '3/10'],
    ['-2^2+3*4', '8'],
    ['(-2)^2', '4'],
    ['2^3^2', '512'],
    ['-2 1/4', '-9/4'],
    ['25%+3:4', '1'],
    ['sqrt(81/16)', '9/4'],
    ['2^-3', '1/8'],
    ['.5+1.', '3/2'],
    ['2(3+4)', '14'],
  ])('evaluates %s exactly', (source, answer) => {
    expect(exact(parse(source))?.toString()).toBe(answer);
  });

  it('rejects malformed mathematical input and undefined arithmetic', () => {
    expect(() => parse('2*(x+1')).toThrow('closing parenthesis');
    expect(() => parse('a=b=c')).toThrow('one equation');
    expect(() => exact(parse('1/0'))).toThrow('Division by zero');
    expect(() => exact(parse('sqrt(-1)'))).toThrow('nonnegative');
    expect(numeric(parse('π'))).toBeCloseTo(Math.PI);
  });

  it('accepts a custom operator with its own notation and exact semantics', () => {
    registerOperator('⊕', {
      glyph: '⊕',
      precedence: 3,
      form: 'infix',
      exact: (a, b) => a.add(b).add(b),
    });
    const expression = parse('2⊕3');
    expect(exact(expression)?.toString()).toBe('8');
    expect(layoutNotation([expression]).elements).toContainEqual(expect.objectContaining({ text: '⊕' }));
  });

  it('solves real linear and quadratic equations with exact or symbolic roots', () => {
    const linear = solveEquation(parse('2x+4=0'));
    const quadratic = solveEquation(parse('x^2-4x+3=0'));
    const radical = solveEquation(parse('x^2=2'));
    expect(linear.kind === 'finite' && linear.values.map((value) => numeric(value))).toEqual([-2]);
    expect(quadratic.kind === 'finite' && quadratic.values.map((value) => numeric(value))).toEqual([
      1, 3,
    ]);
    expect(
      radical.kind === 'finite' && numeric(required(radical.values[1], 'Expected radical.values[1]')),
    ).toBeCloseTo(Math.sqrt(2));
    expect(solveEquation(parse('x^2+1=0')).kind).toBe('none');
    expect(solveEquation(parse('x=x')).kind).toBe('all');
  });
});

describe('transformation verification and provenance', () => {
  it('proves exact equivalence and explicitly reports altered domains', () => {
    expect(verify(parse('(h/2)*(b/2)'), parse('hb/4')).status).toBe('valid');
    expect(verify(parse('(x*x)/(x*x)'), parse('x/x')).status).toBe('valid');
    expect(verify(parse('x/x'), parse('1')).status).toBe('invalid');
    expect(verify(parse('x^0'), parse('1')).status).toBe('invalid');
    expect(verify(parse('4x+8=0'), parse('x=-2')).status).toBe('valid');
    expect(verify(parse('x+1'), parse('x+2')).status).toBe('invalid');
    expect(verify(parse('sqrt(x*x)'), parse('x')).status).toBe('unverified');
  });

  it('supports cancellation, expansion, factoring, substitution and balancing', () => {
    expect(applyOperation(parse('(x*4)/(2*4)'), 'Cancel').verdict.status).toBe('valid');
    expect(applyOperation(parse('(x*4)/(2*x)'), 'Cancel').verdict.status).toBe('invalid');
    const factor = applyOperation(parse('x^2-4*x+3'), 'Factor');
    expect(factor.verdict.status).toBe('valid');
    expect(applyOperation(factor.after, 'Expand').verdict.status).toBe('valid');
    const distributed = applyOperation(parse('(a+b)^2'), 'Distribute');
    expect(format(distributed.after)).toBe('a^2+ab+ba+b^2');
    expect(distributed.verdict.status).toBe('valid');
    const replaced = applyOperation(parse('x^2+1'), 'Substitute', 'x=2');
    expect(exact(replaced.after)?.toString()).toBe('5');
    expect(applyOperation(parse('1/x'), 'Substitute', 'x=0').verdict.status).toBe('invalid');
    expect(applyOperation(parse('3x=12'), 'Balance equation').verdict.status).toBe('valid');
  });

  it('keeps preserved leaves stable and tracks splits and inversion', () => {
    const before = parse('(x+2)^2');
    const step = rewrite(before, parse('x^2+2*x+2*x+4'), 'Distribute');
    const first = required(
      walk(before).find((element) => element.kind === 'symbol'),
      "Expected walk(before).find(element => element.kind === 'symbol'",
    );
    const outputs = step.provenance.filter((entry) => entry.from === first.id);
    expect(outputs).toHaveLength(3);
    expect(required(outputs[0], 'Expected outputs[0]').to).toBe(first.id);
    expect(new Set(walk(step.after).map((node) => node.id)).size).toBe(walk(step.after).length);
    expect(invert(step).after).toBe(before);
    expect(invert(step).provenance).toContainEqual({
      from: required(outputs[2], 'Expected outputs[2]').to,
      to: first.id,
    });
  });
});

describe('scene layout and animation', () => {
  it('lays out individual symbols, nested fractions, powers and multiline equations', () => {
    const formula = parse('y_1=(sqrt(x^2)+1)/(3/4)');
    const scene = layoutNotation([formula, parse('x=2')]);
    const lines = scene.elements.filter((element) => element.kind === 'line');
    const symbols = scene.elements.filter((element) => element.kind === 'text');
    expect(lines).toHaveLength(2);
    expect(symbols.some((symbol) => symbol.id.endsWith(':subscript'))).toBe(true);
    expect(scene.elements.some((element) => element.kind === 'path')).toBe(true);
    expect(
      scene.elements.every(
        (element) =>
          !('x' in element) ||
          (element.x >= 0 && element.x <= scene.width && element.y >= 0 && element.y <= scene.height),
      ),
    ).toBe(true);
    expect(new Set(scene.elements.map((element) => element.id)).size).toBe(scene.elements.length);
    const symbol = required(
      symbols.find((element) => element.kind === 'text' && element.text === 'x'),
      "Expected symbols.find(element => element.kind === 'text' && element.text === 'x'",
    );
    const shifted = layoutNotation([formula], 36, {
      [required(symbol.owner, 'Expected symbol.owner')]: { x: 5, y: -3 },
    });
    expect(shifted.elements.find((element) => element.id === symbol.id)).toMatchObject({
      x: symbol.x + 5,
      y: symbol.y - 3,
    });
  });

  it('interpolates the active rectangle with the notation on a deterministic timeline', () => {
    const project = demoProject();
    const initial = workspaceScene(project, 0);
    const midpoint = workspaceScene(project, 0.75);
    const final = workspaceScene(project, 1.5);
    const width = (frame: typeof initial) => {
      const rect = required(frame[1], 'Expected frame[1]').scene.elements.find(
        (element) => element.kind === 'rect' && element.id === 'active',
      );
      return rect?.kind === 'rect' ? rect.width : 0;
    };
    expect(rectangleDimensions({ b: 8, h: 6 }, parse('A=(h/2)*(b/2)'))).toEqual({
      base: 4,
      height: 3,
      area: 12,
    });
    expect(width(final)).toBeCloseTo(width(initial) / 2);
    expect(width(midpoint)).toBeCloseTo((width(initial) + width(final)) / 2);
    expect(workspaceScene(project, 0.75)).toEqual(midpoint);
    expect(
      required(initial[0], 'Expected initial[0]').scene.elements.map((element) => element.id),
    ).not.toEqual(required(final[0], 'Expected final[0]').scene.elements.map((element) => element.id));
  });

  it('preserves stable keyframes and handles creation and removal', () => {
    const before = layoutNotation([parse('x')]);
    const after = layoutNotation([parse('y')]);
    const plan = planAnimation(before, after);
    const middle = animationFrame(plan, 0.5);
    expect(animationFrame(plan, 0)).toBe(before);
    expect(animationFrame(plan, 1)).toBe(after);
    expect(middle.elements.map((element) => element.opacity)).toEqual([0.5, 0.5]);
  });

  it('binds geometry to mathematical input and validates workspace files', () => {
    const model = { kind: 'algebra-area', parameters: { a: 4, b: 2 } };
    expect(
      spatialScene(model, parse('a^2+2ab+b^2')).elements.filter((element) =>
        element.id.startsWith('region-'),
      ),
    ).toHaveLength(4);
    expect(() => spatialScene(model, parse('a+b'))).toThrow('equivalent expressions');
    const project = demoProject();
    const reopened = deserialize(JSON.stringify(project));
    expect(reopened).toEqual(project);
    expect(format(required(reopened.clips[2], 'Expected reopened.clips[2]').change.after)).toBe(
      format(required(project.clips[2], 'Expected project.clips[2]').change.after),
    );
    expect(() => deserialize('{"version":1,"items":[]}')).toThrow('workspace');
  });
});

it('stacks recorded steps by expression without mutating the saved history', () => {
  const demo = demoProject();
  const area = demo.items.find((item) => item.id === 'area');
  const quadratic = demo.items.find((item) => item.id === 'quadratic');
  if (area?.kind !== 'expression' || quadratic?.kind !== 'expression')
    throw new Error('Missing fixture expressions');

  const withQuadratic = appendChanges(
    demo,
    quadratic,
    [
      {
        line: 0,
        change: rewrite(
          required(quadratic.expressions[0], 'Expected quadratic.expressions[0]'),
          parse('y=x^2-2x+2'),
          'Edit quadratic',
        ),
      },
    ],
    1,
  );
  const project = appendChanges(
    withQuadratic,
    area,
    [
      {
        line: 0,
        change: rewrite(
          required(area.expressions[0], 'Expected area.expressions[0]'),
          parse('A=(hb)/4'),
          'Regroup area',
        ),
      },
    ],
    2,
  );
  const plan = playbackPlan(project);
  expect(plan.tracks.map((track) => track.id)).toEqual(['area', 'quadratic']);
  expect(plan.steps.slice(-2).map((step) => [step.objectId, step.start, step.end])).toEqual([
    ['area', 6, 8],
    ['quadratic', 8, 9],
  ]);
  expect(project.clips.at(-1)?.start).toBe(7);
  expect(collectionIds(project, 'quadratic')).toEqual(['quadratic', 'graph']);
  const graph = (time: number) =>
    workspaceScene(project, time, plan.clips).find(({ item }) => item.id === 'graph');
  expect(graph(7)?.scene.elements).toContainEqual(expect.objectContaining({ text: '(2, -1)' }));
  expect(graph(9)?.scene.elements).toContainEqual(expect.objectContaining({ text: '(2, 2)' }));
});

describe('fraction subdivisions', () => {
  it.each([
    ['3/10', 10, 3],
    ['6/20', 20, 6],
    ['(1+2)/(5+5)', 10, 3],
    ['0.3', 10, 3],
    ['30%', 10, 3],
    ['q=3/10', 10, 3],
  ])('shows the parts and shaded portions for %s', (source, all, shaded) => {
    for (const kind of ['fraction-circle', 'fraction-bar']) {
      const scene = spatialScene({ kind, parameters: {} }, parse(source));
      expect(scene.elements.filter((element) => element.id.startsWith('part-'))).toHaveLength(all);
      expect(scene.elements.filter((element) => element.id.startsWith('fill-'))).toHaveLength(shaded);
    }
  });

  it('preserves manual overrides and reports subdivisions too dense to draw', () => {
    const override = spatialScene({ kind: 'fraction-circle', parameters: { parts: 5 } }, parse('3/10'));
    expect(override.elements.filter((element) => element.id.startsWith('divider-'))).toHaveLength(5);
    const dense = spatialScene({ kind: 'fraction-bar', parameters: {} }, parse('300/1000'));
    expect(dense.elements.find((element) => element.id === 'fraction')).toMatchObject({
      text: '30% · 1000 parts',
    });
  });
});

it('restores coordinate plane bindings from saved expression links', () => {
  const legacy = demoProject();
  const plane = legacy.items.find((item) => item.id === 'graph');
  if (plane?.kind !== 'spatial') throw new Error('Missing plane fixture');
  plane.spec = { kind: 'plane', parameters: {} };
  legacy.links = legacy.links.map((link) =>
    link.target === plane.id ? { ...link, binding: undefined } : link,
  );

  const reopened = deserialize(JSON.stringify(legacy));
  const restored = reopened.items.find((item) => item.id === plane.id);
  expect(restored).toMatchObject({ spec: { expressionId: 'quadratic' } });
  expect(reopened.links.find((link) => link.target === plane.id)).toMatchObject({
    id: 'graph-binding',
    binding: true,
  });
  expect(
    workspaceScene(reopened, 0).find(({ item }) => item.id === plane.id)?.scene.elements,
  ).toContainEqual(expect.objectContaining({ id: 'curve', kind: 'path' }));
});

it('plots the equation residual and includes an offscreen quadratic vertex by default', () => {
  const expression = parse('4x^2-5x-12=0');
  const plane = spatialScene({ kind: 'plane', parameters: {} }, expression);
  expect(plane.elements).toContainEqual(
    expect.objectContaining({ id: 'sample-label', text: '(2, -6)' }),
  );
  expect(plane.elements.some((element) => element.id === 'tick-y--14')).toBe(true);
  const curve = plane.elements.find((element) => element.id === 'curve');
  expect(curve?.kind === 'path' && curve.points.filter(Boolean).length).toBeGreaterThan(50);

  const restricted = spatialScene({ kind: 'plane', parameters: { yMin: -3 } }, expression);
  expect(restricted.elements.some((element) => element.id === 'sample-label')).toBe(false);
  const empty = spatialScene({ kind: 'plane', parameters: {} });
  expect(empty.elements.some((element) => element.id === 'curve')).toBe(false);
});

it('lays out and writes explicit and implicit algebraic coefficients identically', () => {
  const implicit = parse('4x^2-5x-12=0', 'quadratic-format');
  const explicit = parse('4*x^2-5*x-12=0', 'quadratic-format');
  expect(format(explicit)).toBe('4x^2-5x-12=0');
  expect(format(implicit)).toBe(format(explicit));
  expect(layoutNotation([implicit])).toEqual(layoutNotation([explicit]));
  expect(format(parse('-0.5*x_1'))).toBe('-0.5x_1');
  expect(format(parse('4*(x+1)'))).toBe('4(x+1)');
});

it('keeps the sign visible for explicit numeric and fraction products', () => {
  for (const source of ['4*3', '(h/2)*(b/2)']) {
    const expression = parse(source);
    expect(format(expression)).toBe(source);
    expect(layoutNotation([expression]).elements).toContainEqual(expect.objectContaining({ text: '×' }));
  }
});
