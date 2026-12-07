import { embedDefaults, type EmbedDefinition } from '../src/lib/embed/definition';
import { parse } from '../src/lib/engine/mathematics/expression';
import { rewrite, verify } from '../src/lib/engine/transformations/transform';
import { beginDerivation, legacyChange, recordStep, stepAt } from '../src/lib/workspace/derivations';
import { geometryItem, recordGeometry } from '../src/lib/workspace/geometry';
import { required } from '../src/lib/invariant';

export function parabolaEmbed(): EmbedDefinition {
  const original = parse('y=(x-1)(x-3)', 'factored');
  const polynomial = parse('y=x^2-4x+3', 'polynomial');
  const change = rewrite(original, polynomial, 'Expand the quadratic', verify(original, polynomial));
  const settings = embedDefaults();
  settings.interaction.mode = 'read-only';
  settings.interaction.navigate = false;
  settings.interface.open = false;

  return {
    version: 1,
    settings,
    workspace: {
      version: 1,
      name: 'Axiom parabola',
      items: [
        {
          id: 'quadratic',
          name: 'Quadratic expression',
          kind: 'expression',
          expressions: [polynomial],
          position: { x: 0, y: 65 },
        },
        {
          id: 'plane',
          name: 'Coordinate plane',
          kind: 'spatial',
          position: { x: 390, y: 0 },
          spec: { kind: 'plane', expressionId: 'quadratic', parameters: { marker: 2 } },
        },
      ],
      links: [{ id: 'parabola-binding', source: 'quadratic', target: 'plane', binding: true }],
      clips: [
        {
          id: 'expand',
          objectId: 'quadratic',
          line: 0,
          start: 0,
          duration: 3,
          easing: 'ease-in-out',
          change,
        },
      ],
    },
  };
}

export function completeEmbed(): EmbedDefinition {
  const definition = parabolaEmbed();
  const root = parse('2+2', 'root');
  const sum = parse('4', 'sum');
  const reverse = parse('2*2', 'reverse');
  const first = beginDerivation([root]);
  const change = (after: typeof root) =>
    legacyChange(rewrite(root, after, 'Rewrite', verify(root, after)), 'rewrite');
  const main = recordStep(first, first.head, 'sum', [{ line: 0, change: change(sum) }]);
  const branched = recordStep(main, first.head, 'product', [{ line: 0, change: change(reverse) }]);

  let triangle = geometryItem('triangle', 'triangle', { x: 0, y: 380 });
  for (const [index, key] of ['a', 'b', 'c'].entries()) {
    triangle = recordGeometry(
      triangle,
      required(triangle.derivation?.head, 'Triangle history required'),
      { kind: 'dimension-source', key, text: String(index + 3) },
      'triangle-' + key,
    );
  }
  triangle.help = { enabled: true, selected: { 'pythagoras-proof': true }, animate: false };

  definition.workspace.items.push(
    {
      kind: 'expression',
      id: 'branches',
      name: 'Alternative solutions',
      derivation: branched,
      expressions: stepAt(branched).expressions,
      position: { x: 500, y: 400 },
    },
    triangle,
    {
      kind: 'reference',
      id: 'proof',
      name: 'Pythagoras proof',
      reference: 'pythagoras-proof',
      parentId: 'triangle',
      position: { x: 940, y: 370 },
    },
  );
  return definition;
}
