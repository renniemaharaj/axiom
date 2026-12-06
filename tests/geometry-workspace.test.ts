import { describe, expect, it } from 'vitest';
import { deserialize } from '../src/lib/stores/storage';
import { parse, format } from '../src/lib/engine/mathematics/expression';
import { semanticLabel } from '../src/lib/engine/mathematics/semantics';
import { traceRule } from '../src/lib/engine/transformations/registry';
import { required } from '../src/lib/invariant';
import { connectWorkspace } from '../src/lib/workspace/connections';
import { branchOf, recordStep, stepAt } from '../src/lib/workspace/derivations';
import { recordMeasurementConversion } from '../src/lib/workspace/measurement';
import { geometryCalculation, geometryItem, recordGeometry } from '../src/lib/workspace/geometry';
import { workspaceScene, type ExpressionItem, type Project } from '../src/lib/workspace/project';
import { geometryInput, geometryOutput, vacantInput } from '../src/lib/workspace/signals';
import { playbackPlan, samplePlayback } from '../src/lib/workspace/timeline';

const origin = { x: 0, y: 0 };
function expression(id: string, source: string): ExpressionItem {
  return { id, name: id, kind: 'expression', position: origin, expressions: [parse(source)] };
}

function workspace(...items: Project['items']): Project {
  return { version: 1, name: 'Geometry workspace', items, links: [], clips: [] };
}

function connect(
  project: Project,
  source: string,
  target: string,
  sourceHandle: string,
  targetHandle?: string,
): Project {
  let next = 0;
  const item = required(
    project.items.find((item) => item.id === target),
    'Missing target',
  );
  return connectWorkspace(
    project,
    { source, target, sourceHandle, targetHandle: targetHandle ?? vacantInput(item) },
    () => source + '-' + target + '-' + project.links.length + '-' + ++next,
  );
}

function visual(project: Project, id: string) {
  return required(
    workspaceScene(project, 0, [], 'committed').find((entry) => entry.item.id === id),
    'Missing visual',
  );
}

function output(project: Project, id: string, key: string) {
  const model = required(visual(project, id).geometry, 'Missing geometry');
  return required(
    model.outputs.find((entry) => entry.definition.key === key),
    'Missing output',
  );
}

describe('geometry signals and workspace state', () => {
  it('reacts to numeric and symbolic expressions, supplies multiple consumers and recovers through existing links', () => {
    const rectangle = geometryItem('rectangle', 'rectangle', origin);
    const cube = geometryItem('cube', 'cube', origin);
    const readArea = expression('area', '2A');
    const readVolume = expression('volume', 'V/3');
    const shared = expression('shared', 'x=3');
    const length = expression('length', 'q=2x+3');
    let project = workspace(rectangle, cube, readArea, readVolume, shared, length);
    project = connect(project, 'shared', 'length', 'branch:main');
    project = connect(project, 'length', 'rectangle', 'branch:main', geometryInput('l'));
    project = connect(project, 'rectangle', 'cube', geometryOutput('l'), geometryInput('s'));
    project = connect(project, 'rectangle', 'area', geometryOutput('area'));
    project = connect(project, 'cube', 'volume', geometryOutput('volume'));

    expect(output(project, 'rectangle', 'area').result).toMatchObject({ value: 27, unit: 'cm²' });
    expect(visual(project, 'area').signal?.result).toMatchObject({ value: 54, unit: 'cm²' });
    expect(visual(project, 'volume').signal?.result).toMatchObject({ value: 243, unit: 'cm³' });
    const saved = deserialize(JSON.stringify(project));
    expect(saved.links).toEqual(project.links);
    expect(visual(saved, 'volume').signal?.result).toMatchObject({ value: 243, unit: 'cm³' });

    const invalid = {
      ...project,
      items: project.items.map((item) => (item.id === 'shared' ? expression('shared', 'x=-2') : item)),
    };
    expect(output(invalid, 'cube', 'volume').status).toBe('invalid');
    expect(visual(invalid, 'area').signal?.result.state).toBe('undefined');
    const restored = {
      ...invalid,
      items: invalid.items.map((item) => (item.id === 'shared' ? expression('shared', 'x=4') : item)),
    };
    expect(visual(restored, 'area').signal?.result).toMatchObject({ value: 66, unit: 'cm²' });
    expect(restored.links).toEqual(project.links);
  });

  it('substitutes shared assignments into symbolic measurement aliases and enforces their source domains', () => {
    const rectangle = recordGeometry(
      geometryItem('rectangle', 'r', origin),
      'original',
      { kind: 'dimension', key: 'l', text: 'x-3' },
      'symbolic',
    );
    const consumer = expression('reader', '2A');
    let project = workspace(rectangle, consumer, expression('assignment', 'x=7'));
    project = connect(project, 'r', 'reader', geometryOutput('area'));
    expect(visual(project, 'reader').signal?.result.state).toBe('unresolved');
    project = connect(project, 'assignment', 'reader', 'branch:main');
    expect(visual(project, 'reader').signal?.result).toMatchObject({ value: 24, unit: 'cm²' });
    project = {
      ...project,
      items: project.items.map((item) =>
        item.id === 'assignment' ? expression('assignment', 'x=2') : item,
      ),
    };
    expect(visual(project, 'reader').signal?.result.state).toBe('undefined');
  });

  it('keeps incompatible and circular dimension connections attached without calculating false results', () => {
    const first = geometryItem('square', 'first', origin);
    const second = geometryItem('square', 'second', origin);
    let project = connect(
      workspace(first, second),
      'first',
      'second',
      geometryOutput('area'),
      geometryInput('s'),
    );
    expect(output(project, 'second', 'area').status).toBe('invalid');
    expect(connect(project, 'first', 'second', geometryOutput('s'), geometryInput('s'))).toBe(project);
    project = connect(
      workspace(first, second),
      'first',
      'second',
      geometryOutput('s'),
      geometryInput('s'),
    );
    project = connect(project, 'second', 'first', geometryOutput('s'), geometryInput('s'));
    expect(output(project, 'first', 'area').status).toBe('unresolved');
    expect(output(project, 'second', 'area').status).toBe('unresolved');
    expect(project.links).toHaveLength(2);
  });

  it('restores shape snapshots through branch forks, playback, browsing and persistence', () => {
    const start = geometryItem('triangle', 'triangle', origin);
    const configured = recordGeometry(start, 'original', { kind: 'base-unit', unit: 'cm' }, 'unit');
    const derived = recordGeometry(
      configured,
      'unit',
      { kind: 'derive', illustration: 'triangle-pair' },
      'derive',
    );
    const scaled = recordGeometry(derived, 'derive', { kind: 'scale', factor: '3' }, 'scale');
    const forked = recordGeometry(
      scaled,
      'derive',
      { kind: 'output-unit', key: 'area', unit: 'mm²' },
      'convert',
    );
    const project = deserialize(JSON.stringify(workspace(forked)));
    const history = required(forked.derivation, 'Missing derivation');
    expect(branchOf(history, 'scale').id).toBe('main');
    expect(branchOf(history, 'convert').id).toBe('convert');
    expect(stepAt(history, 'derive').geometry?.illustration).toBe('triangle-pair');
    expect(output(project, 'triangle', 'area').result).toMatchObject({ value: 600, unit: 'mm²' });

    const browse = {
      ...project,
      views: { triangle: { tile: 'triangle', branch: 'main', step: 'scale' } },
    };
    expect(output(browse, 'triangle', 'area').result).toMatchObject({ value: 54, unit: 'cm²' });
    const plan = playbackPlan(project, { mode: 'sequential', duration: 1 });
    expect(plan.steps.map((item) => item.state?.id)).toContain('derive');
    const { samples, displayed } = samplePlayback(plan, 0);
    const frame = workspaceScene(project, 0, [], 'committed', samples, {}, displayed)[0];
    expect(frame?.geometry?.state.illustration).toBeUndefined();
    const completed = samplePlayback(plan, plan.duration);
    const last = workspaceScene(
      project,
      plan.duration,
      [],
      'committed',
      completed.samples,
      {},
      completed.displayed,
    )[0];
    expect(last?.geometry?.state.illustration).toBe('triangle-pair');
  });

  it('records exact, branch-specific measurement conversions on expression outputs', () => {
    const shape = geometryItem('cube', 'cube', origin);
    const project = workspace(shape);
    const model = required(visual(project, 'cube').geometry, 'Missing cube');
    const formula = geometryCalculation(model, output(project, 'cube', 'volume'), 'formula', origin);
    const source = required(formula.derivation, 'Missing formula history').head;
    const converted = recordMeasurementConversion(formula, source, 'litres', 'L');
    const fork = recordMeasurementConversion(converted, source, 'millilitres', 'mL');
    const saved = deserialize(JSON.stringify(workspace(fork)));
    expect(visual(saved, 'formula').signal?.result).toMatchObject({ value: 27, unit: 'mL' });
    const recalled = {
      ...saved,
      views: { formula: { tile: 'formula', branch: 'main', step: 'litres' } },
    };
    expect(visual(recalled, 'formula').signal?.result).toMatchObject({ value: 0.027, unit: 'L' });
    expect(() => recordMeasurementConversion(converted, source, 'invalid', 'cm')).toThrow(
      'Incompatible',
    );
  });

  it('records structured formula construction, user algebra and constrained reverse solutions', () => {
    const rectangle = recordGeometry(
      geometryItem('rectangle', 'r', origin),
      'original',
      { kind: 'dimension', key: 'l', text: '2x+3' },
      'length',
    );
    const changed = recordGeometry(
      rectangle,
      'length',
      { kind: 'dimension', key: 'w', text: 'x' },
      'width',
    );
    const project = workspace(changed);
    const geometry = required(visual(project, 'r').geometry, 'Missing rectangle');
    const tile = geometryCalculation(geometry, output(project, 'r', 'area'), 'formula', origin);
    let history = required(tile.derivation, 'Missing formula history');
    let original = stepAt(history);
    const tree = required(original.expressions[0], 'Missing expression');
    const expansion = traceRule(tree, { rule: 'expand', source: tree.id });
    const expanded = required(expansion.at(-1), 'Missing expansion step').after;
    const simplification = traceRule(expanded, { rule: 'simplify', source: expanded.id });
    for (const [index, change] of [...expansion, ...simplification].entries()) {
      history = recordStep(history, original.id, 'algebra-' + index, [{ line: 0, change }]);
      original = stepAt(history);
    }
    expect(format(required(original.expressions[0], 'Missing expanded product'))).toBe('2x^2+3x');
    expect(original.conditions[0]).toContain('Required: x>0');

    const square = recordGeometry(
      geometryItem('square', 's', origin),
      'original',
      { kind: 'dimension', key: 's', text: 'x' },
      'side',
    );
    const squareProject = workspace(square);
    const model = required(visual(squareProject, 's').geometry, 'Missing square');
    const equation = geometryCalculation(model, output(squareProject, 's', 'area'), 'equation', origin, {
      text: '49',
      unit: 'cm²',
    });
    const step = stepAt(required(equation.derivation, 'Missing equation history'));
    expect(semanticLabel(required(step.expressions[0], 'Missing equation'), step.conditions[0])).toBe(
      'x = 7',
    );
  });
});
