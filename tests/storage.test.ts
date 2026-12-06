import { expect, it } from 'vitest';
import { required } from '../src/lib/invariant';
import { deserialize } from '../src/lib/stores/storage';
import { parse } from '../src/lib/engine/mathematics/expression';
import { previewRule } from '../src/lib/engine/transformations/registry';
import { beginDerivation, recordStep, stepAt } from '../src/lib/workspace/derivations';
import { demoProject, type ExpressionItem, type Project } from '../src/lib/workspace/project';

it('rejects invalid playback settings before restoring clips', () => {
  const project = demoProject();
  const [clip, ...rest] = project.clips;
  const invalid = { ...required(clip, 'Expected a demo clip.'), easing: 'invalid' };
  expect(() => deserialize(JSON.stringify({ ...project, clips: [invalid, ...rest] }))).toThrow(
    'clips.0.easing',
  );
});

it('rejects invalid nested rule requests and connection flags', () => {
  const expression = parse('1+2');
  const change = previewRule(expression, { rule: 'execute', source: expression.id });
  const derivation = recordStep(beginDerivation([expression]), 'original', 'computed', [
    { line: 0, change },
  ]);
  const item: ExpressionItem = {
    id: 'math',
    name: 'Expression',
    kind: 'expression',
    position: { x: 0, y: 0 },
    expressions: stepAt(derivation).expressions,
    derivation,
  };
  const project: Project = { version: 1, name: 'Workspace', items: [item], links: [], clips: [] };
  expect(deserialize(JSON.stringify(project))).toEqual(project);

  const steps = derivation.steps.map((step) => ({
    ...step,
    changes: step.changes.map((entry) => ({
      ...entry,
      change: { ...entry.change, request: { rule: 'execute', source: 42 } },
    })),
  }));
  expect(() =>
    deserialize(
      JSON.stringify({
        ...project,
        items: [{ ...item, derivation: { ...derivation, steps } }],
      }),
    ),
  ).toThrow('request.source');
  expect(() =>
    deserialize(
      JSON.stringify({
        ...project,
        links: [{ id: 'edge', source: 'math', target: 'math', binding: 'true' }],
      }),
    ),
  ).toThrow('links.0.binding');
});

it('rejects duplicate identities in a top-level expression snapshot', () => {
  const project = demoProject();
  const item = project.items.find((item) => item.kind === 'expression');
  if (item?.kind !== 'expression') throw new Error('Expected a demo expression.');
  const expression = required(item.expressions[0], 'Expected a demo expression line.');
  const items = project.items.map((entry) =>
    entry === item ? { ...item, expressions: [expression, expression] } : entry,
  );
  expect(() => deserialize(JSON.stringify({ ...project, items }))).toThrow(
    'duplicate expression elements',
  );
});
