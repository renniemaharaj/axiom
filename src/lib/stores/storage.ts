import { operator, reserveExpressionIdentities, type Expr } from '../engine/mathematics/expression';
import type { Link, Project } from '../workspace/project';

const storageKey = 'axiom.workspace.v1';
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function validExpression(value: unknown, depth = 0): value is Expr {
  if (!object(value) || typeof value.id !== 'string' || depth > 80) return false;
  if (value.kind === 'number') return typeof value.value === 'string' && /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.value);
  if (value.kind === 'symbol') return typeof value.value === 'string' && /^\p{L}(?:_[\p{L}\d]+)?$/u.test(value.value);
  if (value.kind !== 'operation' || typeof value.op !== 'string' || !Array.isArray(value.args)) return false;
  const definition = operator(value.op);
  return !!definition && value.args.length === (definition.form === 'infix' ? 2 : 1)
    && value.args.every(child => validExpression(child, depth + 1));
}

function restoreGraphBindings(project: Project): Project {
  const expressions = new Set(project.items.filter(item => item.kind === 'expression').map(item => item.id));
  const promoted = new Set<string>();
  const incoming = new Map<string, Link[]>();

  for (const link of project.links) {
    if (!expressions.has(link.source)) continue;
    const links = incoming.get(link.target);
    if (links) links.push(link);
    else incoming.set(link.target, [link]);
  }

  const items = project.items.map(item => {
    if (item.kind !== 'spatial' || item.spec.expressionId || !['plane', 'graph'].includes(item.spec.kind)) return item;
    const links = incoming.get(item.id);
    if (links?.length !== 1) return item;

    const [link] = links;
    promoted.add(link.id);
    return { ...item, spec: { ...item.spec, expressionId: link.source } };
  });

  if (!promoted.size) return project;
  return { ...project, items, links: project.links.map(link => promoted.has(link.id) ? { ...link, binding: true } : link) };
}

export function deserialize(text: string): Project {
  const data: unknown = JSON.parse(text);
  if (!object(data) || data.version !== 1 || typeof data.name !== 'string'
    || !Array.isArray(data.items) || !Array.isArray(data.links) || !Array.isArray(data.clips)) {
    throw new Error('This file is not an Axiom workspace.');
  }

  const ids = new Set<string>();
  const expressions = new Map<string, number>();

  for (const item of data.items) {
    if (!object(item) || typeof item.id !== 'string' || ids.has(item.id) || typeof item.name !== 'string'
      || !object(item.position) || !finite(item.position.x) || !finite(item.position.y)) {
      throw new Error('The workspace contains an invalid object.');
    }

    ids.add(item.id);
    if (item.kind === 'expression' && Array.isArray(item.expressions) && item.expressions.length
      && item.expressions.every(line => validExpression(line))) {
      if (item.offsets !== undefined && (!object(item.offsets)
        || Object.values(item.offsets).some(value => !object(value) || !finite(value.x) || !finite(value.y)))) {
        throw new Error('The workspace contains invalid symbol positions.');
      }
      expressions.set(item.id, item.expressions.length);
    } else if (!(item.kind === 'spatial' && object(item.spec) && typeof item.spec.kind === 'string'
      && object(item.spec.parameters) && Object.values(item.spec.parameters).every(finite))) {
      throw new Error('The workspace contains invalid mathematics or spatial parameters.');
    }
  }

  for (const item of data.items) {
    if (item.kind === 'spatial' && item.spec.expressionId !== undefined && !expressions.has(item.spec.expressionId)) {
      throw new Error('The workspace contains a missing expression binding.');
    }
  }

  if (!data.links.every(link => object(link) && typeof link.id === 'string'
    && typeof link.source === 'string' && ids.has(link.source) && typeof link.target === 'string' && ids.has(link.target))) {
    throw new Error('The workspace contains broken connections.');
  }

  let previousStart = 0;
  for (const clip of data.clips) {
    if (!object(clip) || typeof clip.id !== 'string' || typeof clip.objectId !== 'string'
      || !finite(clip.start) || clip.start < previousStart || !finite(clip.duration) || clip.duration <= 0
      || !finite(clip.line) || !Number.isInteger(clip.line) || clip.line < 0 || clip.line >= (expressions.get(clip.objectId) ?? 0)
      || !object(clip.change) || typeof clip.change.label !== 'string'
      || !validExpression(clip.change.before) || !validExpression(clip.change.after)
      || !object(clip.change.verdict) || typeof clip.change.verdict.reason !== 'string'
      || !['valid', 'invalid', 'unverified'].includes(String(clip.change.verdict.status))
      || !Array.isArray(clip.change.provenance)
      || !clip.change.provenance.every(pair => object(pair) && typeof pair.from === 'string' && typeof pair.to === 'string')) {
      throw new Error('The workspace contains an invalid animation clip.');
    }
    previousStart = clip.start;
  }

  const project = data as unknown as Project;
  reserveExpressionIdentities([
    ...project.items.flatMap(item => item.kind === 'expression' ? item.expressions : []),
    ...project.clips.flatMap(clip => [clip.change.before, clip.change.after]),
  ]);
  return restoreGraphBindings(project);
}

export function openLocal(): Project | undefined {
  const value = localStorage.getItem(storageKey);
  return value ? deserialize(value) : undefined;
}

export function saveLocal(project: Project): void {
  localStorage.setItem(storageKey, JSON.stringify(project));
}
