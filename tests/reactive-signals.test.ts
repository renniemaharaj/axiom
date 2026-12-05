import { describe, expect, it } from 'vitest';
import { parse, format } from '../src/lib/engine/mathematics/expression';
import { evaluateStructure } from '../src/lib/engine/mathematics/evaluation';
import { traceRule } from '../src/lib/engine/transformations/registry';
import { rewrite } from '../src/lib/engine/transformations/transform';
import { deserialize } from '../src/lib/stores/storage';
import { beginDerivation, branchOutput, legacyChange, recordStep, stepAt } from '../src/lib/workspace/derivations';
import { workspaceScene, type ExpressionItem, type Link, type Project, type SpatialItem } from '../src/lib/workspace/project';
import { structureOutput } from '../src/lib/workspace/signals';
import { playbackPlan, samplePlaybackRun } from '../src/lib/workspace/timeline';

function expression(id: string, source: string): ExpressionItem {
  return { id, name: id, kind: 'expression', position: { x: 0, y: 0 }, expressions: [parse(source, id)] };
}

function spatial(id: string, kind = 'blocks', expressionId?: string): SpatialItem {
  return { id, name: id, kind: 'spatial', position: { x: 0, y: 0 }, spec: { kind, parameters: {}, expressionId } };
}

function edge(source: string, target: string, sourceHandle?: string): Link {
  return { id: source + '-' + target, source, target, sourceHandle, targetHandle: 'input:' + source };
}

function project(items: Project['items'], links: Link[] = []): Project {
  return { version: 1, name: 'Reactive workspace', items, links, clips: [] };
}

function edit(item: ExpressionItem, step: string, source: string, parent?: string): ExpressionItem {
  const history = item.derivation ?? beginDerivation(item.expressions);
  const previous = stepAt(history, parent);
  const change = legacyChange(rewrite(previous.expressions[0], parse(source), 'Edit expression'), 'edit', true);
  const derivation = recordStep(history, previous.id, step, [{ line: 0, change }]);
  return { ...item, derivation, expressions: stepAt(derivation).expressions };
}

function read(workspace: Project, id: string) {
  return workspaceScene(workspace, 0, [], 'committed').find(visual => visual.item.id === id)!;
}

describe('reactive expression signals', () => {
  it('uses named inputs without rewriting the authored expression and preserves connector identity across edits', () => {
    const receiver = { ...expression('sum', '2x+y'), manualBindings: { x: '9', z: '7' } };
    const x = expression('x', 'x=3');
    const y = expression('y', 'y=4');
    const links = [edge('x', 'sum'), edge('y', 'sum')];
    const initial = project([receiver, x, y], links);
    expect(read(initial, 'sum').signal?.result).toMatchObject({ value: 10 });
    expect(format(receiver.expressions[0])).toBe('2x+y');

    const revised = edit(receiver, 'rename', '2x+z');
    const changed = { ...initial, items: [revised, x, y] };
    const sum = read(changed, 'sum').signal!;
    expect(sum.result).toMatchObject({ value: 13 });
    expect(sum.inputs).toMatchObject([
      { handle: 'input:x', state: 'active' },
      { handle: 'input:y', state: 'unused' },
    ]);

    const revisedSource = edit(y, 'z-binding', 'z=3');
    const renamed = { ...changed, items: [revised, x, revisedSource] };
    expect(read(renamed, 'sum').signal?.result).toMatchObject({ value: 9 });
    expect(read(renamed, 'sum').inputs?.[1]).toMatchObject({ handle: 'input:y', state: 'active' });
    const invalid = workspaceScene(renamed, 0, [], 'committed', new Map(), {}, new Map(), new Set(['y']));
    expect(invalid.find(visual => visual.item.id === 'sum')?.inputs?.[1]).toMatchObject({ handle: 'input:y', state: 'unresolved' });

    const unnamed = { ...renamed, items: [revised, x, edit(revisedSource, 'unnamed', '3')] };
    expect(read(unnamed, 'sum').inputs?.[1]).toMatchObject({ handle: 'input:y', state: 'incompatible' });
    const restored = { ...changed, views: { sum: { tile: 'sum', step: 'original', branch: 'main' } } };
    expect(read(restored, 'sum').signal?.result).toMatchObject({ value: 10 });
    expect(read(restored, 'sum').inputs?.[1]).toMatchObject({ handle: 'input:y', state: 'active' });
  });

  it('evaluates chains and fan-out against one timeline snapshot and reports circular dependencies', () => {
    const a = edit(expression('a', 'a=3'), 'a-step', 'a=4');
    const x = expression('x', 'x=2a');
    const sum = expression('sum', 'x²+a');
    const workspace = project([sum, x, a], [edge('a', 'x'), edge('a', 'sum'), edge('x', 'sum')]);
    expect(read(workspace, 'sum').signal?.result).toMatchObject({ value: 68 });
    const run = playbackPlan(workspace).runs[0];
    const frames = new Map([['a', [samplePlaybackRun(run, run.start)]]]);
    const state = workspaceScene(workspace, run.start, [], 'committed', frames);
    expect(state.find(visual => visual.item.id === 'sum')?.signal?.result).toMatchObject({ value: 39 });

    const reduced = new Map([['a', [samplePlaybackRun(run, run.start, true)]]]);
    const withoutMotion = workspaceScene(workspace, run.start, [], 'committed', reduced);
    expect(withoutMotion.find(visual => visual.item.id === 'sum')?.signal?.result).toMatchObject({ value: 39 });
    expect(sum.derivation).toBeUndefined();

    const cycle = project([expression('a', 'a=x+1'), x, sum], [
      edge('a', 'x'), edge('x', 'a'), edge('a', 'sum'), edge('x', 'sum'),
    ]);
    expect(read(cycle, 'sum').signal?.result).toMatchObject({ state: 'unresolved', reason: 'Circular variable dependency' });
  });

  it('indicates redundant and conflicting bindings and ignores conflicts for unused names', () => {
    const x = expression('first', 'x=1/3');
    const same = expression('second', 'x=2/6');
    const different = expression('second', 'x=2/3');
    const total = { ...expression('sum', '3x'), manualBindings: { x: '9' } };
    const links = [edge('first', 'sum'), edge('second', 'sum')];

    const redundant = read(project([x, same, total], links), 'sum').signal!;
    expect(redundant.result).toMatchObject({ value: 1 });
    expect(redundant.inputs).toEqual(expect.arrayContaining([expect.objectContaining({ detail: 'Identical bindings for x' })]));

    const conflict = read(project([x, different, total], links), 'sum').signal!;
    expect(conflict.result).toMatchObject({ state: 'unresolved' });
    expect(conflict.inputs.map(input => input.state)).toEqual(['conflicting', 'conflicting']);

    const unrelated = edit(total, 'constant', '2+4');
    const unused = read(project([x, different, unrelated], links), 'sum').signal!;
    expect(unused.result).toMatchObject({ value: 6 });
    expect(unused.inputs.map(input => input.state)).toEqual(['unused', 'unused']);
  });

  it('keeps an unavailable component attached and restores it through timeline navigation and round trips', () => {
    const original = { ...expression('total', '2x+3x'), manualBindings: { x: '1' }, structureExpanded: true };
    const start = project([original]);
    const handle = read(start, 'total').components?.find(port => port.label === '3x')?.handle;
    expect(handle).toBeDefined();
    const before = original.expressions[0];
    const [change] = traceRule(before, { rule: 'simplify', source: before.id });
    const derivation = recordStep(beginDerivation([before]), 'original', 'simplified', [{ line: 0, change }]);
    const revised = { ...original, derivation, expressions: stepAt(derivation).expressions };
    const connected = project([revised, spatial('component'), spatial('whole'), spatial('value')], [
      edge('total', 'component', handle), edge('total', 'whole', structureOutput), edge('total', 'value', branchOutput('main')),
    ]);

    const saved = deserialize(JSON.stringify(connected));
    expect(read(saved, 'total').signal?.result).toMatchObject({ value: 5 });
    expect(read(saved, 'total').components).toContainEqual({ handle, label: 'Component unavailable', occupied: true });
    expect(read(saved, 'component').scene.elements).toContainEqual(expect.objectContaining({ text: 'Component unavailable' }));
    expect(read(saved, 'value').scene.elements.filter(shape => shape.kind === 'rect')).toHaveLength(5);

    const restored = { ...saved, views: { total: { tile: 'total', step: 'original', branch: 'main' } } };
    const reopened = deserialize(JSON.stringify(restored));
    expect(read(reopened, 'total').components).toContainEqual(expect.objectContaining({ handle, label: '3x', occupied: true }));
    const whole = read(reopened, 'whole').scene.elements;
    expect(whole.filter(element => element.id.includes(':caption:expression:notation:'))).toEqual(expect.arrayContaining([
      expect.objectContaining({ text: '2' }), expect.objectContaining({ text: 'x' }), expect.objectContaining({ text: '3' }),
    ]));
    expect(whole).toContainEqual(expect.objectContaining({ text: '+' }));
    expect(read(reopened, 'component').signal).toBeUndefined();
    expect(read(reopened, 'component').scene.elements).toContainEqual(expect.objectContaining({ id: expect.stringContaining(':total'), text: 'Result', label: '3' }));
  });

  it('follows the selected branch for live outputs and preserves explicit branch connections', () => {
    const original = expression('x', 'x=2');
    const revised = edit(edit(original, 'four', 'x=4'), 'six', 'x=6', 'original');
    const live = { ...edge('x', 'live', branchOutput('main')), followView: true };
    const fixed = edge('x', 'fixed', branchOutput('main'));
    const workspace = project([revised, expression('live', 'x+1'), expression('fixed', 'x+1')], [live, fixed]);
    expect(read(workspace, 'live').signal?.result).toMatchObject({ value: 7 });
    expect(read(workspace, 'fixed').signal?.result).toMatchObject({ value: 5 });
    const main = { ...workspace, views: { x: { tile: 'x', step: 'four', branch: 'main' } } };
    expect(read(main, 'live').signal?.result).toMatchObject({ value: 5 });
  });

  it('plots partially resolved functions and leaves unbound parameters missing', () => {
    const functionTile = expression('math', 'y=ax²+b');
    const a = expression('a', 'a=2');
    const b = expression('b', 'b=1');
    const graph = spatial('graph', 'graph', 'math');
    const links = [edge('a', 'math'), { ...edge('math', 'graph'), binding: true, targetHandle: undefined }];
    const incomplete = project([functionTile, a, b, graph], links);
    expect(read(incomplete, 'graph').scene.elements).toContainEqual(expect.objectContaining({ text: 'Missing b' }));

    graph.spec.parameters = { marker: 1 };
    const complete = { ...incomplete, links: [...links, edge('b', 'math')] };
    expect(read(complete, 'math').signal?.result).toMatchObject({ state: 'unresolved', reason: 'Missing x' });
    expect(read(complete, 'graph').scene.elements).toContainEqual(expect.objectContaining({ text: '(1, 3)' }));
  });

  it('preserves precedence, exact arithmetic, equality, pending shifts and large quantities', () => {
    const result = (source: string) => evaluateStructure(parse(source)).result;
    expect(result('2-(2-3)')).toMatchObject({ value: 3 });
    expect(result('2/2/2')).toMatchObject({ exact: { n: 1n, d: 2n } });
    expect(result('600<<2')).toMatchObject({ value: 6 });
    expect(result('sqrt(2)')).toMatchObject({ state: 'resolved', value: Math.SQRT2 });
    expect(result('2x/0')).toMatchObject({ state: 'undefined', reason: 'Division by zero' });
    expect(result('2^10000')).toMatchObject({ state: 'undefined' });
    expect(result('3=4')).toEqual({ state: 'truth', value: false });
    for (const source of ['2x=6', 'x²=4', 'x=x+1']) {
      expect(read(project([expression('copy', source)]), 'copy').signal).toMatchObject({
        result: { state: 'unresolved' }, binding: undefined,
      });
    }

    const legacy = project([expression('total', '2^100'), spatial('blocks', 'blocks', 'total')], [
      { id: 'old-link', source: 'total', target: 'blocks', binding: true },
    ]);
    const scaled = read(deserialize(JSON.stringify(legacy)), 'blocks').scene.elements;
    expect(scaled.filter(shape => shape.kind === 'rect').length).toBeLessThanOrEqual(40);
    expect(scaled).toContainEqual(expect.objectContaining({ text: expect.stringContaining('1 block = ') }));
  });

  it('renders subtraction, partitioning, dimensional products and nested symbolic groups', () => {
    const subjects = ['2-(-2)-2', '8/2/2', '2*2*2', '2(3+x)'].map((source, index) => expression('expr' + index, source));
    const views = subjects.map((_, index) => spatial('blocks' + index));
    const links = subjects.map((subject, index) => edge(subject.id, views[index].id, structureOutput));
    const workspace = project([...subjects, ...views], links);
    const shapes = (index: number) => read(workspace, 'blocks' + index).scene.elements;
    expect(shapes(0).some(shape => shape.tone === 'negative-region')).toBe(true);
    expect(shapes(1).filter(shape => shape.id.includes(':share:'))).toHaveLength(4);
    expect(shapes(2).filter(shape => shape.id.includes(':grid:'))).toHaveLength(8);
    expect(shapes(3).some(shape => shape.kind === 'path' && shape.id.endsWith(':parentheses'))).toBe(true);
    expect(shapes(3)).toContainEqual(expect.objectContaining({ text: 'Awaiting value for x' }));
  });
});
