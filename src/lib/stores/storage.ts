import { format, operator, reserveExpressionIdentities, walk, type Expr } from '../engine/mathematics/expression';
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

function validSnapshot(value: unknown, count: number): value is Expr[] {
  if (!Array.isArray(value) || value.length !== count || !value.every(line => validExpression(line))) return false;
  const identities = value.flatMap(line => walk(line).map(part => part.id));
  return new Set(identities).size === identities.length;
}

function validDerivation(value: unknown, expressions: Expr[]): boolean {
  if (!object(value) || typeof value.head !== 'string' || !Array.isArray(value.steps) || !value.steps.length) return false;
  const seen = new Map<string, Expr[]>();

  for (const step of value.steps) {
    if (!object(step) || typeof step.id !== 'string' || seen.has(step.id)
      || !validSnapshot(step.expressions, expressions.length) || !Array.isArray(step.changes)
      || !Array.isArray(step.conditions) || step.conditions.length !== expressions.length
      || !step.conditions.every(line => Array.isArray(line) && line.every(condition => typeof condition === 'string'))) return false;

    const parent = typeof step.parent === 'string' ? seen.get(step.parent) : undefined;
    if (seen.size ? !parent || !step.changes.length : step.parent !== undefined || step.changes.length) return false;
    const changed = new Set<number>();
    for (const entry of step.changes) {
      if (!object(entry) || !Number.isInteger(entry.line) || !object(entry.change)) return false;
      const line = Number(entry.line);
      const change = entry.change;
      if (line < 0 || line >= expressions.length || changed.has(line) || typeof change.label !== 'string'
        || typeof change.rule !== 'string' || !['equivalent', 'solution-set', 'conditional', 'modification', 'unverified'].includes(String(change.proof))
        || !validExpression(change.before) || !validExpression(change.after)
        || !object(change.verdict) || !['valid', 'invalid', 'unverified'].includes(String(change.verdict.status))
        || typeof change.verdict.reason !== 'string' || !Array.isArray(change.provenance)
        || !change.provenance.every(pair => object(pair) && typeof pair.from === 'string' && typeof pair.to === 'string')
        || !Array.isArray(change.conditions) || !change.conditions.every(condition => typeof condition === 'string')
        || !parent || JSON.stringify(change.before) !== JSON.stringify(parent[line])
        || JSON.stringify(change.after) !== JSON.stringify(step.expressions[line])) return false;
      changed.add(line);
    }

    if (parent && step.expressions.some((line, index) => !changed.has(index)
      && JSON.stringify(line) !== JSON.stringify(parent[index]))) return false;
    seen.set(step.id, step.expressions);
  }

  const head = seen.get(value.head);
  return !!head && head.every((line, index) => format(line) === format(expressions[index])
    && JSON.stringify(line) === JSON.stringify(expressions[index]));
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
      if (item.pendingEntry !== undefined && typeof item.pendingEntry !== 'boolean') {
        throw new Error('The workspace contains an invalid expression draft.');
      }
      if (item.dimensions !== undefined && (!object(item.dimensions) || !finite(item.dimensions.width)
        || !finite(item.dimensions.height) || item.dimensions.width < 170 || item.dimensions.width > 1600
        || item.dimensions.height < 125 || item.dimensions.height > 1200)) {
        throw new Error('The workspace contains invalid expression dimensions.');
      }
      if (item.derivation !== undefined && !validDerivation(item.derivation, item.expressions)) {
        throw new Error('The workspace contains invalid solution history.');
      }
      expressions.set(item.id, item.expressions.length);
    } else if (!(item.kind === 'spatial' && object(item.spec) && typeof item.spec.kind === 'string'
      && object(item.spec.parameters) && Object.values(item.spec.parameters).every(finite)
      && (item.spec.followWrittenDenominator === undefined || typeof item.spec.followWrittenDenominator === 'boolean'))) {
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
    ...project.items.flatMap(item => item.kind === 'expression'
      ? [...item.expressions, ...item.derivation?.steps.flatMap(step => step.expressions) ?? []] : []),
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
