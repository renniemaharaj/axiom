import { required } from '../src/lib/invariant';
import { describe, expect, it } from 'vitest';
import { parse, format } from '../src/lib/engine/mathematics/expression';
import { evaluateStructure } from '../src/lib/engine/mathematics/evaluation';
import { traceRule } from '../src/lib/engine/transformations/registry';
import { rewrite } from '../src/lib/engine/transformations/transform';
import { deserialize } from '../src/lib/stores/storage';
import {
  connectWorkspace,
  removeWorkspaceObjects,
  setSpatialBinding,
} from '../src/lib/workspace/connections';
import {
  beginDerivation,
  branchOutput,
  legacyChange,
  recordStep,
  stepAt,
} from '../src/lib/workspace/derivations';
import {
  workspaceScene,
  type ExpressionItem,
  type Link,
  type Project,
  type SpatialItem,
} from '../src/lib/workspace/project';
import { structureOutput } from '../src/lib/workspace/signals';
import {
  playbackPlan,
  samplePlayback,
  samplePlaybackRun,
  type PlaybackFrame,
} from '../src/lib/workspace/timeline';

function expression(id: string, source: string): ExpressionItem {
  return {
    id,
    name: id,
    kind: 'expression',
    position: { x: 0, y: 0 },
    expressions: [parse(source, id)],
  };
}

function spatial(id: string, kind = 'blocks', expressionId?: string): SpatialItem {
  return {
    id,
    name: id,
    kind: 'spatial',
    position: { x: 0, y: 0 },
    spec: { kind, parameters: {}, expressionId },
  };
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
  const change = legacyChange(
    rewrite(
      required(previous.expressions[0], 'Expected previous.expressions[0]'),
      parse(source),
      'Edit expression',
    ),
    'edit',
    true,
  );
  const derivation = recordStep(history, previous.id, step, [
    { line: 0, change: required(change, 'Expected a simplification step.') },
  ]);
  return { ...item, derivation, expressions: stepAt(derivation).expressions };
}

function read(workspace: Project, id: string) {
  return required(
    workspaceScene(workspace, 0, [], 'committed').find((visual) => visual.item.id === id),
    "Expected workspaceScene(workspace, 0, [], 'committed').find(visual => visual.item.id === id",
  );
}

describe('reactive expression signals', () => {
  it('uses named inputs without rewriting the authored expression and preserves connector identity across edits', () => {
    const receiver = { ...expression('sum', '2x+y'), manualBindings: { x: '9', z: '7' } };
    const x = expression('x', 'x=3');
    const y = expression('y', 'y=4');
    const links = [edge('x', 'sum'), edge('y', 'sum')];
    const initial = project([receiver, x, y], links);
    expect(read(initial, 'sum').signal?.result).toMatchObject({ value: 10 });
    expect(format(required(receiver.expressions[0], 'Expected receiver.expressions[0]'))).toBe('2x+y');

    const revised = edit(receiver, 'rename', '2x+z');
    const changed = { ...initial, items: [revised, x, y] };
    const sum = required(read(changed, 'sum').signal, "Expected read(changed, 'sum').signal");
    expect(sum.result).toMatchObject({ value: 13 });
    expect(sum.inputs).toMatchObject([
      { handle: 'input:x', state: 'active' },
      { handle: 'input:y', state: 'unused' },
    ]);

    const revisedSource = edit(y, 'z-binding', 'z=3');
    const renamed = { ...changed, items: [revised, x, revisedSource] };
    expect(read(renamed, 'sum').signal?.result).toMatchObject({ value: 9 });
    expect(read(renamed, 'sum').inputs?.[1]).toMatchObject({ handle: 'input:y', state: 'active' });
    const invalid = workspaceScene(
      renamed,
      0,
      [],
      'committed',
      new Map<string, PlaybackFrame[]>(),
      {},
      new Map<string, PlaybackFrame>(),
      new Set(['y']),
    );
    expect(invalid.find((visual) => visual.item.id === 'sum')?.inputs?.[1]).toMatchObject({
      handle: 'input:y',
      state: 'unresolved',
    });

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
    const run = required(playbackPlan(workspace).runs[0], 'Expected playbackPlan(workspace).runs[0]');
    const frames = new Map([['a', [samplePlaybackRun(run, run.start)]]]);
    const state = workspaceScene(workspace, run.start, [], 'committed', frames);
    expect(state.find((visual) => visual.item.id === 'sum')?.signal?.result).toMatchObject({
      value: 39,
    });

    const reduced = new Map([['a', [samplePlaybackRun(run, run.start, true)]]]);
    const withoutMotion = workspaceScene(workspace, run.start, [], 'committed', reduced);
    expect(withoutMotion.find((visual) => visual.item.id === 'sum')?.signal?.result).toMatchObject({
      value: 39,
    });
    expect(sum.derivation).toBeUndefined();

    const cycle = project(
      [expression('a', 'a=x+1'), x, sum],
      [edge('a', 'x'), edge('x', 'a'), edge('a', 'sum'), edge('x', 'sum')],
    );
    expect(read(cycle, 'sum').signal?.result).toMatchObject({
      state: 'unresolved',
      reason: 'Circular variable dependency',
    });
  });

  it('indicates redundant and conflicting bindings and ignores conflicts for unused names', () => {
    const x = expression('first', 'x=1/3');
    const same = expression('second', 'x=2/6');
    const different = expression('second', 'x=2/3');
    const total = { ...expression('sum', '3x'), manualBindings: { x: '9' } };
    const links = [edge('first', 'sum'), edge('second', 'sum')];

    const redundant = required(
      read(project([x, same, total], links), 'sum').signal,
      "Expected read(project([x, same, total], links), 'sum').signal",
    );
    expect(redundant.result).toMatchObject({ value: 1 });
    expect(redundant.inputs).toEqual(
      expect.arrayContaining([expect.objectContaining({ detail: 'Identical bindings for x' })]),
    );

    const conflict = required(
      read(project([x, different, total], links), 'sum').signal,
      "Expected read(project([x, different, total], links), 'sum').signal",
    );
    expect(conflict.result).toMatchObject({ state: 'unresolved' });
    expect(conflict.inputs.map((input) => input.state)).toEqual(['conflicting', 'conflicting']);

    const unrelated = edit(total, 'constant', '2+4');
    const unused = required(
      read(project([x, different, unrelated], links), 'sum').signal,
      "Expected read(project([x, different, unrelated], links), 'sum').signal",
    );
    expect(unused.result).toMatchObject({ value: 6 });
    expect(unused.inputs.map((input) => input.state)).toEqual(['unused', 'unused']);
  });

  it('keeps an unavailable component attached and restores it through timeline navigation and round trips', () => {
    const original = {
      ...expression('total', '2x+3x'),
      manualBindings: { x: '1' },
      structureExpanded: true,
    };
    const start = project([original]);
    const handle = read(start, 'total').components?.find((port) => port.label === '3x')?.handle;
    expect(handle).toBeDefined();
    const before = required(original.expressions[0], 'Expected original.expressions[0]');
    const [change] = traceRule(before, { rule: 'simplify', source: before.id });
    const derivation = recordStep(beginDerivation([before]), 'original', 'simplified', [
      { line: 0, change: required(change, 'Expected a simplification step.') },
    ]);
    const revised = { ...original, derivation, expressions: stepAt(derivation).expressions };
    const connected = project(
      [revised, spatial('component'), spatial('whole'), spatial('value')],
      [
        edge('total', 'component', handle),
        edge('total', 'whole', structureOutput),
        edge('total', 'value', branchOutput('main')),
      ],
    );

    const saved = deserialize(JSON.stringify(connected));
    expect(read(saved, 'total').signal?.result).toMatchObject({ value: 5 });
    expect(read(saved, 'total').components).toContainEqual({
      handle,
      label: 'Component unavailable',
      occupied: true,
    });
    expect(read(saved, 'component').scene.elements).toContainEqual(
      expect.objectContaining({ text: 'Component unavailable' }),
    );
    expect(read(saved, 'value').scene.elements.filter((shape) => shape.kind === 'rect')).toHaveLength(5);

    const restored = { ...saved, views: { total: { tile: 'total', step: 'original', branch: 'main' } } };
    const reopened = deserialize(JSON.stringify(restored));
    expect(read(reopened, 'total').components).toContainEqual(
      expect.objectContaining({ handle, label: '3x', occupied: true }),
    );
    const whole = read(reopened, 'whole').scene.elements;
    expect(whole.filter((element) => element.id.includes(':caption:expression:notation:'))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ text: '2' }),
        expect.objectContaining({ text: 'x' }),
        expect.objectContaining({ text: '3' }),
      ]),
    );
    expect(whole).toContainEqual(expect.objectContaining({ text: '+' }));
    expect(read(reopened, 'component').signal).toBeUndefined();
    expect(
      read(reopened, 'component').scene.elements.find(
        (element) =>
          element.id.includes(':total') && element.kind === 'text' && element.text === 'Result',
      ),
    ).toMatchObject({ label: '3' });
  });

  it('follows the selected branch for live outputs and preserves explicit branch connections', () => {
    const original = expression('x', 'x=2');
    const revised = edit(edit(original, 'four', 'x=4'), 'six', 'x=6', 'original');
    const live = { ...edge('x', 'live', branchOutput('main')), followView: true };
    const fixed = edge('x', 'fixed', branchOutput('main'));
    const workspace = project(
      [revised, expression('live', 'x+1'), expression('fixed', 'x+1')],
      [live, fixed],
    );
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
    const links = [
      edge('a', 'math'),
      { ...edge('math', 'graph'), binding: true, targetHandle: undefined },
    ];
    const incomplete = project([functionTile, a, b, graph], links);
    expect(read(incomplete, 'graph').scene.elements).toContainEqual(
      expect.objectContaining({ text: 'Missing b' }),
    );

    graph.spec.parameters = { marker: 1 };
    const complete = { ...incomplete, links: [...links, edge('b', 'math')] };
    expect(read(complete, 'math').signal?.result).toMatchObject({
      state: 'unresolved',
      reason: 'Missing x',
    });
    expect(read(complete, 'graph').scene.elements).toContainEqual(
      expect.objectContaining({ text: '(1, 3)' }),
    );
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
        result: { state: 'unresolved' },
        binding: undefined,
      });
    }

    const legacy = project(
      [expression('total', '2^100'), spatial('blocks', 'blocks', 'total')],
      [{ id: 'old-link', source: 'total', target: 'blocks', binding: true }],
    );
    const scaled = read(deserialize(JSON.stringify(legacy)), 'blocks').scene.elements;
    expect(scaled.filter((shape) => shape.kind === 'rect').length).toBeLessThanOrEqual(40);
    expect(scaled.some((mark) => mark.kind === 'text' && mark.text.includes('1 block = '))).toBe(true);
  });

  it('renders subtraction, partitioning, dimensional products and nested symbolic groups', () => {
    const subjects = ['2-(-2)-2', '8/2/2', '2*2*2', '2(3+x)'].map((source, index) =>
      expression('expr' + index, source),
    );
    const views = subjects.map((_, index) => spatial('blocks' + index));
    const links = subjects.map((subject, index) =>
      edge(subject.id, required(views[index], 'Expected views[index]').id, structureOutput),
    );
    const workspace = project([...subjects, ...views], links);
    const shapes = (index: number) => read(workspace, 'blocks' + index).scene.elements;
    expect(shapes(0).some((shape) => shape.tone === 'negative-region')).toBe(true);
    expect(shapes(1).filter((shape) => shape.id.includes(':share:'))).toHaveLength(4);
    expect(shapes(2).filter((shape) => shape.id.includes(':grid:'))).toHaveLength(8);
    expect(shapes(3).some((shape) => shape.kind === 'path' && shape.id.endsWith(':parentheses'))).toBe(
      true,
    );
    expect(shapes(3)).toContainEqual(expect.objectContaining({ text: 'Awaiting value for x' }));
  });
});

it('uses the browsed derivation step for both the signal and the base notation scene', () => {
  const original = expression('total', 'x=2');
  const revised = edit(original, 'four', 'x=4');
  const revisedProject = project([revised]);
  const browsed = {
    ...revisedProject,
    views: { total: { tile: 'total', branch: 'main', step: 'original' } },
  };
  const visual = read(browsed, 'total');
  const digits = visual.scene.elements
    .filter((element) => element.kind === 'text')
    .map((element) => element.text);
  expect(visual.signal?.result).toMatchObject({ state: 'resolved', value: 2 });
  expect(digits).toContain('2');
  expect(digits).not.toContain('4');
});

it('recovers a circular dependency and propagates undefined and corrected values to all receivers', () => {
  const cycle = expression('a', 'a=x+1');
  const x = expression('x', 'x=2a');
  const sum = expression('sum', 'x+a');
  const square = expression('square', 'x^2');
  const links = [
    edge('a', 'x'),
    edge('x', 'a'),
    edge('x', 'sum'),
    edge('a', 'sum'),
    edge('x', 'square'),
  ];

  const workspace = project([sum, square, x, cycle], links);
  expect(read(workspace, 'sum').signal?.result).toMatchObject({
    state: 'unresolved',
    reason: 'Circular variable dependency',
  });

  const invalid = edit(cycle, 'invalid-denominator', 'a=1/0');
  const broken = { ...workspace, items: [sum, square, x, invalid] };
  for (const id of ['sum', 'square']) {
    expect(read(broken, id).signal?.result).toMatchObject({
      state: 'unresolved',
      reason: 'Division by zero',
    });
  }

  const fixed = edit(invalid, 'fixed-denominator', 'a=1/3');
  const recovered = { ...workspace, items: [sum, square, x, fixed] };
  expect(read(recovered, 'sum').signal?.result).toMatchObject({ exact: { n: 1n, d: 1n } });
  expect(read(recovered, 'square').signal?.result).toMatchObject({ exact: { n: 4n, d: 9n } });
  expect(
    required(read(recovered, 'a').signal?.inputs[0], "Expected read(recovered, 'a').signal?.inputs[0]")
      .state,
  ).toBe('unused');
  expect(recovered.links).toBe(links);
});

it('allocates distinct dynamic connectors and preserves remaining links when a connection is removed', () => {
  const a = expression('a', 'a=2');
  const b = expression('b', 'b=3');
  const sum = expression('sum', 'a+b');
  let nextId = 0;
  const allocate = () => String(++nextId);
  const original = project([a, b, sum]);
  const first = connectWorkspace(
    original,
    { source: 'a', target: 'sum', targetHandle: 'input:new' },
    allocate,
  );
  const occupied = connectWorkspace(
    first,
    { source: 'b', target: 'sum', targetHandle: 'input:new' },
    allocate,
  );
  expect(occupied).toBe(first);

  const both = connectWorkspace(
    first,
    { source: 'b', target: 'sum', targetHandle: 'input:2' },
    allocate,
  );
  expect(read(both, 'sum').signal?.result).toMatchObject({ value: 5 });
  expect(both.links.map((link) => link.targetHandle)).toEqual(['input:new', 'input:2']);
  const disconnected = removeWorkspaceObjects(
    both,
    [],
    [required(first.links[0], 'Expected first.links[0]').id],
  );
  expect(disconnected.links).toEqual([both.links[1]]);
  expect(read(disconnected, 'sum').signal?.result).toMatchObject({
    state: 'unresolved',
    reason: 'Missing a',
  });
  expect(read(both, 'sum').signal?.result).toMatchObject({ value: 5 });
  expect(original.links).toHaveLength(0);
});

it('updates the spatial binding and its persisted link together on rebind and deletion', () => {
  const first = expression('first', 'y=x+1');
  const second = expression('second', 'y=x+2');
  const graph = spatial('graph', 'graph');
  let nextId = 0;
  const allocate = () => 'connection-' + ++nextId;
  const initial = project([first, second, graph]);
  const bound = setSpatialBinding(initial, graph, first.id, allocate);
  expect(read(bound, 'graph').scene.elements).toContainEqual(
    expect.objectContaining({ text: '(2, 3)' }),
  );
  const rebound = connectWorkspace(
    bound,
    { source: second.id, target: graph.id, sourceHandle: branchOutput('main') },
    allocate,
  );
  expect(rebound.links).toHaveLength(1);
  expect(rebound.links[0]).toMatchObject({
    source: second.id,
    target: graph.id,
    binding: true,
    followView: true,
  });
  const saved = deserialize(JSON.stringify(rebound));
  expect(read(saved, 'graph').scene.elements).toContainEqual(
    expect.objectContaining({ text: '(2, 4)' }),
  );

  const disconnected = removeWorkspaceObjects(saved, [second.id], []);
  expect(disconnected.links).toHaveLength(0);
  expect(disconnected.items.find((item) => item.id === graph.id)).toMatchObject({
    spec: { expressionId: undefined },
  });
  expect(read(disconnected, 'graph').scene.elements.some((element) => element.id === 'curve')).toBe(
    false,
  );
});

it('times dependent runs and samples the selected branch without rewriting saved state', () => {
  const source = edit(edit(expression('a', 'a=2'), 'four', 'a=4'), 'six', 'a=6', 'original');
  const target = edit(expression('sink', 'a+1'), 'squared', 'a^2');
  const workspace = project([target, source], [edge('a', 'sink')]);
  const plan = playbackPlan(workspace, { mode: 'sequential', duration: 1 });
  const [main, fork, dependent] = plan.runs;
  if (!main || !fork || !dependent) throw new Error('Missing fixture: main, fork, dependent');
  expect([main.branch.id, fork.branch.id, dependent.objectId]).toEqual(['main', 'six', 'sink']);
  expect(fork.start).toBe(main.end);
  expect(dependent.start).toBe(fork.end);

  const navigation = samplePlayback(plan, fork.start + 0.1);
  expect(navigation.displayed.get('a')).toMatchObject({
    branch: 'six',
    state: { id: 'original' },
    navigation: true,
  });
  expect(navigation.samples.get('a')?.map((frame) => frame.branch)).toEqual(['main', 'six']);
  const finished = samplePlayback(plan, plan.duration);
  expect(finished.displayed.get('sink')?.state.id).toBe('squared');
  expect(source.derivation?.head).toBe('six');
  expect(format(required(source.expressions[0], 'Expected source.expressions[0]'))).toBe('a=6');
});

it('publishes a number line position to expressions and follows the first line of its bound input', () => {
  const line = spatial('line', 'number-line');
  line.spec.parameters.position = -3;
  const consumer = expression('consumer', 'abs(x)+1');
  const output = edge(line.id, consumer.id);
  const manual = project([line, consumer], [output]);
  expect(workspaceScene(manual, 0, [], 'committed')[1]?.signal?.result).toMatchObject({
    state: 'resolved',
    value: 4,
  });

  const driver = expression('driver', 'x=1/2');
  driver.expressions.push(parse('100'));
  const bound = setSpatialBinding(
    project([line, consumer, driver], [output]),
    line,
    driver.id,
    () => 'position-input',
  );
  const visuals = workspaceScene(bound, 0, [], 'committed');
  expect(visuals[0]?.scene.elements.find((node) => node.id === 'position-value')).toMatchObject({
    text: '0.5',
  });
  expect(visuals[1]?.signal?.result).toMatchObject({ state: 'resolved', value: 1.5 });
});
