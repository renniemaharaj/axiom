import * as z from 'zod/mini';
import { hasSpatial } from '../engine/spatial/spatial';
import { deserialize } from '../stores/storage';
import { checkDepth } from '../stores/workspace-schema';
import { solutionBranches } from '../workspace/derivations';
import type { Project } from '../workspace/project';
import { referenceById } from '../workspace/references/registry';

const bool = z.boolean();
const range = (min: number, max: number) => z.number().check(z.minimum(min), z.maximum(max));
const size = z.int().check(z.minimum(120), z.maximum(4096));
const settingsSchema = z.strictObject({
  interaction: z.strictObject({
    mode: z.enum(['interactive', 'read-only']),
    edit: bool,
    move: bool,
    navigate: bool,
  }),
  interface: z.strictObject({
    toolbar: bool,
    left: bool,
    right: bool,
    timeline: bool,
    transport: bool,
    help: bool,
    open: bool,
  }),
  presentation: z.strictObject({
    theme: z.enum(['system', 'light', 'dark']),
    background: z.enum(['standard', 'transparent']),
    viewport: z.enum(['fit', 'authored']),
    padding: range(0, 0.45),
    responsive: bool,
    width: size,
    height: size,
  }),
  playback: z.strictObject({
    autoplay: z.enum(['off', 'initialization', 'visible']),
    loop: bool,
    speed: range(0.1, 5),
    initialTime: z.optional(range(0, 86400)),
    branch: z.optional(z.strictObject({ tile: z.string(), id: z.string() })),
    mode: z.enum(['active', 'sequential', 'parallel']),
    scope: z.enum(['workspace', 'branch']),
    focusedExpression: z.optional(z.string()),
    participants: z.record(z.string(), z.array(z.string())),
    easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out']),
    stepDuration: range(0.1, 20),
    explanations: bool,
  }),
});

export type EmbedSettings = z.infer<typeof settingsSchema>;

export interface EmbedDefinition {
  version: 1;
  workspace: Project;
  settings: EmbedSettings;
}

export function embedDefaults(): EmbedSettings {
  return {
    interaction: { mode: 'interactive', edit: true, move: true, navigate: true },
    interface: {
      toolbar: false,
      left: false,
      right: false,
      timeline: false,
      transport: true,
      help: true,
      open: true,
    },
    presentation: {
      theme: 'system',
      background: 'standard',
      viewport: 'fit',
      padding: 0.14,
      responsive: true,
      width: 800,
      height: 480,
    },
    playback: {
      autoplay: 'off',
      loop: false,
      speed: 1,
      mode: 'active',
      scope: 'workspace',
      participants: {},
      easing: 'ease-in-out',
      stepDuration: 1.25,
      explanations: true,
    },
  };
}

const rawData = z.unknown();
type RawData = z.output<typeof rawData>;

const envelope = z.strictObject({
  version: z.literal(1),
  workspace: rawData,
  settings: rawData,
});
const maximumBytes = 5_000_000;

function checkResources(value: RawData): void {
  const pending = [value];
  let entries = 0;
  while (pending.length) {
    const entry = pending.pop();
    if (++entries > 250_000) throw new Error('The embed contains too many data elements.');
    if (typeof entry === 'string' && entry.length > 4096)
      throw new Error('The embed contains an oversized text field.');
    if (typeof entry === 'number' && (!Number.isFinite(entry) || Math.abs(entry) > 1e12))
      throw new Error('The embed contains a number outside the supported range.');
    if (entry === null || typeof entry !== 'object') continue;

    for (const [key, child] of Object.entries(entry)) {
      if (
        Object.hasOwn(Object.prototype, key) ||
        (key === 'id' && typeof child === 'string' && Object.hasOwn(Object.prototype, child))
      )
        throw new Error('The embed contains a reserved identifier.');
      if (key.length > 4096) throw new Error('The embed contains an oversized key.');
      pending.push(child);
    }
  }
}

function checkCatalog(project: Project, settings?: EmbedSettings): void {
  if (project.items.length > 200 || project.links.length > 600 || project.clips.length > 600)
    throw new Error('The embed exceeds the workspace object, connection or clip limit.');

  for (const item of project.items) {
    if (item.kind === 'spatial' && !hasSpatial(item.spec.kind))
      throw new Error('The embed contains an unsupported spatial tile.');
    if (item.kind === 'reference' && !referenceById(item.reference))
      throw new Error('The embed contains an unsupported reference tile.');
    if (item.kind === 'expression' && (item.derivation?.steps.length ?? 0) > 600)
      throw new Error('The embed contains too many derivation steps in one tile.');
  }

  const branch = settings?.playback.branch;
  if (!branch) return;
  const owner = project.items.find((item) => item.id === branch.tile);
  if (
    owner?.kind !== 'expression' ||
    !owner.derivation ||
    !solutionBranches(owner.derivation).some((candidate) => candidate.id === branch.id)
  )
    throw new Error('The selected playback branch is unavailable.');
}

function parseData(text: string): RawData {
  if (text.length > maximumBytes || new TextEncoder().encode(text).length > maximumBytes)
    throw new Error('The embed exceeds the 5 MB instruction limit.');

  checkDepth(text);
  const data = rawData.parse(JSON.parse(text));
  checkResources(data);
  return data;
}

export function readEmbed(text: string): EmbedDefinition {
  const parsed = envelope.safeParse(parseData(text));
  if (!parsed.success) throw new Error('Unsupported or invalid Axiom embed instructions.');

  const settings = settingsSchema.safeParse(parsed.data.settings);
  if (!settings.success) throw new Error('Invalid embed settings.');

  const workspace = deserialize(JSON.stringify(parsed.data.workspace));
  checkCatalog(workspace, settings.data);
  return { version: 1, workspace, settings: settings.data };
}

export function readTransferredWorkspace(text: string): Project {
  const workspace = deserialize(JSON.stringify(parseData(text)));
  checkCatalog(workspace);
  return workspace;
}
