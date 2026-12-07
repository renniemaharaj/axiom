import { reserveExpressionIdentities, walk, type Expr } from '../engine/mathematics/expression';
import { branchOutput, mainBranch, pinOutput, solutionBranches } from '../workspace/derivations';
import {
  geometryPortAvailable,
  isGeometryOutput,
  isStructuralOutput,
  vacantInput,
} from '../workspace/signals';
import { manualQuantity } from '../engine/mathematics/evaluation';
import type { Link, Project } from '../workspace/project';
import type { Derivation } from '../workspace/derivations';
import { parseWorkspace } from './workspace-schema';

const storageKey = 'axiom.workspace.v1';
function validSnapshot(expressions: Expr[]): boolean {
  const identities = expressions.flatMap((line) => walk(line).map((part) => part.id));
  return new Set(identities).size === identities.length;
}

function validDerivation(value: Derivation, expressions: Expr[]): boolean {
  const seen = new Map<string, Expr[]>();
  const parents = new Map<string, string>();

  const originalShape = value.steps[0]?.geometry?.shape;
  for (const step of value.steps) {
    if (
      seen.has(step.id) ||
      step.geometry?.shape !== originalShape ||
      !validSnapshot(step.expressions) ||
      step.conditions.length !== step.expressions.length
    )
      return false;

    const parent = typeof step.parent === 'string' ? seen.get(step.parent) : undefined;
    if (seen.size ? !parent || !step.changes.length : step.parent !== undefined || step.changes.length)
      return false;
    if (
      step.lineEdit !== undefined &&
      (step.lineEdit !== true || !parent || step.expressions.length === parent.length)
    )
      return false;
    if (parent && !step.lineEdit && step.expressions.length !== parent.length) return false;
    const changed = new Set<number>();
    for (const entry of step.changes) {
      const { line, change } = entry;
      if (
        line < 0 ||
        line >= step.expressions.length ||
        changed.has(line) ||
        !parent ||
        JSON.stringify(change.before) !== JSON.stringify(parent[line]) ||
        JSON.stringify(change.after) !== JSON.stringify(step.expressions[line])
      )
        return false;
      changed.add(line);
    }

    if (
      parent &&
      !step.lineEdit &&
      step.expressions.some(
        (line, index) => !changed.has(index) && JSON.stringify(line) !== JSON.stringify(parent[index]),
      )
    )
      return false;
    seen.set(step.id, step.expressions);
    if (typeof step.parent === 'string') parents.set(step.id, step.parent);
  }

  const branchIds = new Set<string>();
  const ancestries = new Map<string, Set<string>>();
  if (value.branches) {
    const owned = new Set<string>();
    for (const branch of value.branches) {
      if (branchIds.has(branch.id) || !seen.has(branch.tip)) return false;

      if (!branchIds.size) {
        if (branch.id !== mainBranch || branch.fork !== undefined || branch.parent !== undefined)
          return false;
      } else if (
        typeof branch.parent !== 'string' ||
        typeof branch.fork !== 'string' ||
        !ancestries.get(branch.parent)?.has(branch.fork) ||
        branch.tip === branch.fork
      )
        return false;

      const ancestry = new Set<string>();
      let cursor: string | undefined = branch.tip;
      while (cursor !== undefined && cursor !== branch.fork) {
        if (owned.has(cursor)) return false;
        owned.add(cursor);
        ancestry.add(cursor);
        cursor = parents.get(cursor);
      }
      if (cursor !== branch.fork) return false;
      if (typeof branch.parent === 'string') {
        for (let ancestor = cursor; ancestor !== undefined; ancestor = parents.get(ancestor))
          ancestry.add(ancestor);
      }
      ancestries.set(branch.id, ancestry);
      branchIds.add(branch.id);
    }
    if (owned.size !== seen.size) return false;
  }

  if (value.pins) {
    const ids = new Set<string>();
    for (const pin of value.pins) {
      if (
        ids.has(pin.id) ||
        !seen.has(pin.step) ||
        (branchIds.size && !ancestries.get(pin.branch)?.has(pin.step))
      )
        return false;
      ids.add(pin.id);
    }
  }

  const head = seen.get(value.head);
  return head !== undefined && JSON.stringify(head) === JSON.stringify(expressions);
}

function restoreGraphBindings(project: Project): Project {
  const expressions = new Set(
    project.items.filter((item) => item.kind === 'expression').map((item) => item.id),
  );
  const promoted = new Set<string>();
  const incoming = new Map<string, Link[]>();

  for (const link of project.links) {
    if (!expressions.has(link.source)) continue;
    const links = incoming.get(link.target);
    if (links) links.push(link);
    else incoming.set(link.target, [link]);
  }

  const items = project.items.map((item) => {
    if (
      item.kind !== 'spatial' ||
      item.spec.expressionId ||
      !['plane', 'graph'].includes(item.spec.kind)
    )
      return item;
    const links = incoming.get(item.id);
    const link = links?.[0];
    if (!link || links?.length !== 1) return item;
    promoted.add(link.id);
    return { ...item, spec: { ...item.spec, expressionId: link.source } };
  });

  if (!promoted.size) return project;
  return {
    ...project,
    items,
    links: project.links.map((link) => (promoted.has(link.id) ? { ...link, binding: true } : link)),
  };
}

export function deserialize(text: string): Project {
  return validateWorkspace(parseWorkspace(text));
}

function validateWorkspace(project: Project): Project {
  const items = new Map(project.items.map((item) => [item.id, item]));
  if (items.size !== project.items.length) throw new Error('The workspace contains duplicate objects.');

  for (const item of project.items) {
    if (item.kind === 'reference') continue;
    if (item.kind === 'spatial') {
      if (
        item.spec.expressionId !== undefined &&
        items.get(item.spec.expressionId)?.kind !== 'expression'
      ) {
        throw new Error('The workspace contains a missing expression binding.');
      }
      continue;
    }

    if (!validSnapshot(item.expressions))
      throw new Error('The workspace contains duplicate expression elements.');
    if (item.derivation && !validDerivation(item.derivation, item.expressions)) {
      throw new Error('The workspace contains invalid solution history.');
    }
    for (const source of Object.values(item.manualBindings ?? {})) {
      try {
        if (manualQuantity(source)) continue;
      } catch (error) {
        throw new Error('The workspace contains invalid manual variable assignments.', { cause: error });
      }
      throw new Error('The workspace contains invalid manual variable assignments.');
    }
  }

  let previousStart = 0;
  const clipIds = new Set<string>();
  for (const clip of project.clips) {
    const owner = items.get(clip.objectId);
    if (
      clipIds.has(clip.id) ||
      owner?.kind !== 'expression' ||
      clip.start < previousStart ||
      clip.duration <= 0 ||
      clip.line < 0 ||
      clip.line >= owner.expressions.length
    ) {
      throw new Error('The workspace contains an invalid animation clip.');
    }
    clipIds.add(clip.id);
    previousStart = clip.start;
  }

  for (const [id, view] of Object.entries(project.views ?? {})) {
    if (items.get(id)?.kind !== 'expression' || view.tile !== id) {
      throw new Error('The workspace contains invalid expression views.');
    }
  }

  const linkIds = new Set<string>();
  const targetHandles = new Set<string>();
  for (const link of project.links) {
    if (linkIds.has(link.id)) throw new Error('The workspace contains duplicate connections.');
    linkIds.add(link.id);

    const target = items.get(link.target);
    if (!target || !items.has(link.source))
      throw new Error('The workspace contains broken connections.');

    if (target.kind === 'reference' || items.get(link.source)?.kind === 'reference')
      throw new Error('Reference tiles do not accept computational connections.');

    if (link.targetHandle) {
      const key = JSON.stringify([target.id, link.targetHandle]);
      if (targetHandles.has(key) || link.targetHandle === vacantInput(target)) {
        throw new Error('The workspace contains duplicate input connectors.');
      }
      if (
        link.targetHandle.startsWith('input:geometry:') &&
        (target.kind !== 'expression' || !geometryPortAvailable(target, link.targetHandle, []))
      ) {
        throw new Error('The workspace contains an invalid geometry input connection.');
      }
      targetHandles.add(key);
    }

    if (link.sourceHandle === undefined) continue;
    const item = items.get(link.source);
    const branches =
      item?.kind === 'expression' && item.derivation ? solutionBranches(item.derivation) : [];
    const pins = item?.kind === 'expression' ? (item.derivation?.pins ?? []) : [];
    if (
      item?.kind !== 'expression' ||
      (link.sourceHandle !== branchOutput(mainBranch) &&
        !isStructuralOutput(link.sourceHandle) &&
        !isGeometryOutput(item, link.sourceHandle) &&
        !branches.some((branch) => branchOutput(branch.id) === link.sourceHandle) &&
        !pins.some((pin) => pinOutput(pin.id) === link.sourceHandle))
    ) {
      throw new Error('The workspace contains an invalid expression output connection.');
    }
  }
  reserveExpressionIdentities([
    ...project.items.flatMap((item) =>
      item.kind === 'expression'
        ? [...item.expressions, ...(item.derivation?.steps.flatMap((step) => step.expressions) ?? [])]
        : [],
    ),
    ...project.clips.flatMap((clip) => [clip.change.before, clip.change.after]),
  ]);
  const references = new Set<string>();
  const referenceCanvases = project.referenceCanvases?.map((entry) => {
    if (references.has(entry.reference))
      throw new Error('The workspace contains duplicate reference canvases.');
    references.add(entry.reference);
    return { ...entry, project: validateWorkspace(entry.project) };
  });
  if (project.activeReferenceCanvas && !references.has(project.activeReferenceCanvas)) {
    throw new Error('The active reference canvas is missing.');
  }
  return restoreGraphBindings(referenceCanvases ? { ...project, referenceCanvases } : project);
}

export function openLocal(): Project | undefined {
  const value = localStorage.getItem(storageKey);
  return value ? deserialize(value) : undefined;
}

export function saveLocal(project: Project): void {
  localStorage.setItem(storageKey, JSON.stringify(project));
}
