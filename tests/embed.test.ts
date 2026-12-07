import { expect, it } from 'vitest';
import { readEmbed } from '../src/lib/embed/definition';
import { embedHtml, embedUrl } from '../src/lib/embed/host';
import { evaluationLabel } from '../src/lib/engine/mathematics/evaluation';
import { required } from '../src/lib/invariant';
import { workspaceScene } from '../src/lib/workspace/project';
import { completeEmbed, parabolaEmbed } from './embed-fixture';

const runtime = 'https://axiom.thewriterco.com/embed';

it('reconstructs the same scenes, help preferences, derivations and links from the workspace definition', () => {
  const authored = completeEmbed();
  const restored = readEmbed(JSON.stringify(authored));
  expect(restored).toEqual(JSON.parse(JSON.stringify(authored)));
  expect(restored.workspace.items.find((item) => item.id === 'triangle')?.help?.enabled).toBe(true);
  const output = (project: typeof authored.workspace, time: number) =>
    workspaceScene(project, time).map(({ item, scene, geometry, signal }) => ({
      id: item.id,
      scene,
      result: signal && evaluationLabel(signal.result),
      measurements: geometry?.outputs.map(({ definition, result }) => [
        definition.key,
        evaluationLabel(result),
      ]),
    }));
  expect(output(restored.workspace, 1)).toEqual(output(authored.workspace, 1));
  expect(output(restored.workspace, 3)).toEqual(output(authored.workspace, 3));
});

it('encodes smaller workspace URLs and safely serializes script delimiters for HTML', () => {
  const definition = parabolaEmbed();
  definition.workspace.name = '</script><b>Axiom – quadratic</b>';
  const instructions = JSON.stringify(definition);
  const url = embedUrl(runtime, instructions);
  expect(url).toBeTruthy();
  const encoded = new URL(required(url, 'Expected an embed URL')).hash.slice('#workspace='.length);
  expect(readEmbed(decodeURIComponent(encoded))).toEqual(definition);
  expect(embedUrl(runtime, instructions + ' '.repeat(8000))).toBeUndefined();
  const html = embedHtml(runtime, definition, instructions);
  expect(html.match(/<\/script>/g)).toHaveLength(1);
  expect(html).toContain('loading="lazy"');
  expect(html).not.toContain('allow-popups');
});

it('rejects invalid versions, tile kinds, resource usage and settings', () => {
  const definition = parabolaEmbed();
  expect(() => readEmbed('{')).toThrow();
  expect(() => readEmbed(JSON.stringify({ ...definition, version: 2 }))).toThrow('Unsupported');
  definition.settings.presentation.padding = 1;
  expect(() => readEmbed(JSON.stringify(definition))).toThrow('Invalid embed settings');
  definition.settings.presentation.padding = 0;
  const plane = definition.workspace.items.find((item) => item.kind === 'spatial');
  if (!plane) throw new Error('Expected a coordinate plane.');
  plane.spec.kind = 'unregistered';
  expect(() => readEmbed(JSON.stringify(definition))).toThrow('unsupported spatial tile');
  expect(() => readEmbed(' '.repeat(5_000_001))).toThrow('5 MB');
  expect(() => readEmbed(JSON.stringify({ ...definition, ['__proto__']: {} }))).toThrow('reserved');
});
