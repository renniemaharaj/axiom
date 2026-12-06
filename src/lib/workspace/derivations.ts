import type { AngleUnit } from '../engine/mathematics/trigonometry';
import type { UnitId } from '../engine/measurement/units';
import type { GeometryState } from '../engine/geometry/state';
import { required } from '../invariant';
import { format, isRelation, ungroup, type Expr } from '../engine/mathematics/expression';
import { mapConditions, mergeConditions } from '../engine/mathematics/constraints';
import { indexExpression, substituteSymbols } from '../engine/mathematics/structure';
import type { MathematicalChange } from '../engine/transformations/registry';
import type { Transformation } from '../engine/transformations/transform';

interface StepMetadata {
  angleMode?: AngleUnit | undefined;
  geometry?: GeometryState | undefined;
  unit?: UnitId | undefined;
}

export interface DerivationStep extends StepMetadata {
  id: string;
  parent?: string | undefined;
  group?: { id: string; label: string } | undefined;
  lineEdit?: boolean | undefined;
  expressions: Expr[];
  conditions: string[][];
  changes: { line: number; change: MathematicalChange }[];
}

export interface SolutionBranch {
  id: string;
  name: string;
  tip: string;
  parent?: string | undefined;
  fork?: string | undefined;
  color: number;
}

export interface PinnedOutput {
  id: string;
  branch: string;
  step: string;
  name: string;
}

export interface Derivation {
  head: string;
  steps: DerivationStep[];
  branches?: SolutionBranch[] | undefined;
  pins?: PinnedOutput[] | undefined;
}

export function beginDerivation(
  expressions: Expr[],
  metadata?: StepMetadata,
  conditions = expressions.map((): string[] => []),
): Derivation {
  const root: DerivationStep = {
    id: 'original',
    expressions,
    conditions,
    ...metadata,
    changes: [],
  };
  return { head: root.id, steps: [root] };
}

export function stepAt(derivation: Derivation, id = derivation.head): DerivationStep {
  return (
    derivation.steps.find((step) => step.id === id) ??
    derivation.steps.find((step) => step.id === derivation.head) ??
    required(derivation.steps[0], 'A derivation requires an original step.')
  );
}

export function stepPath(derivation: Derivation, tip = derivation.head): DerivationStep[] {
  const path: DerivationStep[] = [];
  let step: DerivationStep | undefined = stepAt(derivation, tip);
  const steps = new Map(derivation.steps.map((entry) => [entry.id, entry]));

  while (step) {
    path.push(step);
    step = step.parent ? steps.get(step.parent) : undefined;
  }

  return path.reverse();
}

function updateConditions(previous: string[], change: MathematicalChange): string[] {
  const request = change.request;
  let conditions = previous;
  if (request?.rule === 'substitute') {
    const selected = indexExpression(change.before).get(request.source)?.node;
    const replacement = indexExpression(change.after).get(request.source)?.node;
    if (selected?.kind === 'symbol' && replacement) {
      const substitutions = new Map([[selected.value, replacement]]);
      conditions = mapConditions(previous, (guard) => substituteSymbols(guard, substitutions));
    }
  }
  return mergeConditions(conditions, change.conditions);
}

export const mainBranch = 'main';

export function solutionBranches(derivation: Derivation): SolutionBranch[] {
  if (derivation.branches) return derivation.branches;
  const main: SolutionBranch = {
    id: mainBranch,
    name: 'Main',
    tip: required(derivation.steps[0], 'A derivation requires an original step.').id,
    color: 0,
  };
  const branches: SolutionBranch[] = [main];
  const owners = new Map([[main.tip, main]]);
  for (const step of derivation.steps.slice(1)) {
    const parentId = required(step.parent, 'A solution step requires a parent.');
    const parent = required(owners.get(parentId), 'The parent solution step is missing.');
    let branch = parent;
    if (parent.tip !== step.parent) {
      branch = {
        id: step.id,
        name: 'Branch ' + branches.length,
        tip: step.id,
        parent: parent.id,
        fork: step.parent,
        color: branches.length,
      };
      branches.push(branch);
    }
    branch.tip = step.id;
    owners.set(step.id, branch);
  }
  return branches;
}

export function branchOf(derivation: Derivation, step: string): SolutionBranch {
  const branches = solutionBranches(derivation);
  return (
    branches.find((branch) => ownedSteps(derivation, branch).some((entry) => entry.id === step)) ??
    required(branches[0], 'A derivation requires a main branch.')
  );
}

export function ownedSteps(derivation: Derivation, branch: SolutionBranch): DerivationStep[] {
  const path = stepPath(derivation, branch.tip);
  return branch.fork ? path.slice(path.findIndex((step) => step.id === branch.fork) + 1) : path;
}

export function branchOrder(derivation: Derivation): SolutionBranch[] {
  const branches = solutionBranches(derivation);
  const visit = (parent?: string): SolutionBranch[] =>
    branches
      .filter((branch) => branch.parent === parent)
      .flatMap((branch) => [branch, ...visit(branch.id)]);
  return visit();
}

export const branchColor = (color: number): string => `hsl(${(254 + color * 137.508) % 360} 62% 55%)`;
export const branchOutput = (id: string): string => 'branch:' + id;
export const pinOutput = (id: string): string => 'pin:' + id;

export function recordStep(
  derivation: Derivation,
  base: string,
  id: string,
  changes: DerivationStep['changes'],
  activeBranch?: string,
  group?: DerivationStep['group'],
  replacement?: Expr[],
  metadata?: StepMetadata,
): Derivation {
  const parent = derivation.steps.find((step) => step.id === base);
  if (!parent || derivation.steps.some((step) => step.id === id))
    throw new Error('This solution step is no longer available.');

  const expressions = (replacement ?? parent.expressions).slice();
  const conditions = replacement
    ? replacement.map((expression, line) => {
        const previous = parent.expressions[line];
        return previous && format(previous) === format(expression)
          ? (parent.conditions[line] ?? [])
          : [];
      })
    : parent.conditions.slice();
  for (const { line, change } of changes) {
    if (parent.expressions[line] !== change.before)
      throw new Error('The mathematical expression changed. Select the element again.');
    expressions[line] = change.after;
    conditions[line] = updateConditions(conditions[line] ?? [], change);
  }

  const geometryChanged =
    metadata?.geometry !== undefined &&
    JSON.stringify(metadata.geometry) !== JSON.stringify(parent.geometry);
  const angleModeChanged =
    metadata?.angleMode !== undefined && metadata.angleMode !== (parent.angleMode ?? 'rad');
  const unitChanged = metadata?.unit !== undefined && metadata.unit !== parent.unit;
  if (
    !changes.length ||
    (!geometryChanged &&
      !unitChanged &&
      !angleModeChanged &&
      !replacement &&
      changes.every(({ change }) => format(change.before) === format(change.after)))
  )
    return derivation;
  const existing = derivation.steps.find(
    (step) =>
      step.parent === base &&
      (!geometryChanged || JSON.stringify(step.geometry) === JSON.stringify(metadata?.geometry)) &&
      (!angleModeChanged || step.angleMode === metadata?.angleMode) &&
      (!unitChanged || step.unit === metadata?.unit) &&
      step.changes.length === changes.length &&
      (!replacement ||
        (step.expressions.length === replacement.length &&
          step.expressions.every((expression, line) => {
            const next = replacement[line];
            return next !== undefined && format(expression) === format(next);
          }))) &&
      step.changes.every(({ line, change }, index) => {
        const next = changes[index];
        return (
          next !== undefined &&
          line === next.line &&
          change.rule === next.change.rule &&
          format(change.after) === format(next.change.after) &&
          change.conditions.join('|') === next.change.conditions.join('|')
        );
      }),
  );
  if (existing) return { ...derivation, head: existing.id };

  const branches = solutionBranches(derivation);
  const selected = branches.find((branch) => branch.id === activeBranch);
  const owner =
    selected && ownedSteps(derivation, selected).some((step) => step.id === base)
      ? selected
      : branchOf(derivation, base);
  const updated =
    owner.tip === base
      ? branches.map((branch) => (branch.id === owner.id ? { ...branch, tip: id } : branch))
      : [
          ...branches,
          {
            id,
            name: 'Branch ' + branches.length,
            tip: id,
            parent: owner.id,
            fork: base,
            color: branches.length,
          },
        ];
  const entry: DerivationStep = {
    id,
    parent: parent.id,
    geometry: metadata?.geometry ?? parent.geometry,
    unit: metadata?.unit ?? parent.unit,
    angleMode: metadata?.angleMode ?? parent.angleMode,
    expressions,
    conditions,
    changes,
    group,
    lineEdit: replacement ? true : undefined,
  };
  return { ...derivation, head: id, steps: [...derivation.steps, entry], branches: updated };
}

export function legacyChange(
  change: Transformation,
  rule: string,
  modification = false,
): MathematicalChange {
  const original = ungroup(change.before);
  const relation = original.kind === 'operation' && isRelation(original.op);
  let proof: MathematicalChange['proof'] = 'unverified';
  if (modification) proof = 'modification';
  else if (change.verdict.status === 'valid') proof = relation ? 'solution-set' : 'equivalent';
  return {
    ...change,
    rule,
    proof,
    conditions: [],
  };
}

export function projectionAnchor(
  derivation: Derivation | undefined,
  line: number,
  tip?: string,
): { expression: Expr; conditions: string[]; preservesExpression: boolean } | undefined {
  if (!derivation) return undefined;
  const path = stepPath(derivation, tip);
  let step = stepAt(derivation, path[0]?.id);
  let preservesExpression = true;

  for (const descendant of path.slice(1)) {
    if (descendant.lineEdit) {
      step = descendant;
      preservesExpression = true;
      continue;
    }
    const change = descendant.changes.find((entry) => entry.line === line)?.change;
    if (!change) continue;
    if (change.proof === 'solution-set') {
      preservesExpression = false;
    } else if (change.proof !== 'equivalent' && change.proof !== 'conditional') {
      step = descendant;
      preservesExpression = true;
    }
  }

  const expression = step.expressions[line];
  return expression
    ? { expression, conditions: step.conditions[line] ?? [], preservesExpression }
    : undefined;
  return undefined;
}

export const stepLabel = (step: DerivationStep): string =>
  step.changes.map(({ change }) => change.label).join(', ') || 'Original expression';
export const stepText = (step: DerivationStep): string =>
  step.expressions.map((line) => format(line)).join(' • ');

interface StepGroup<T> {
  id: string;
  label?: string | undefined;
  steps: T[];
}

export function groupDerivationSteps<T extends { id: string }>(
  steps: readonly T[],
  groupFor: (step: T) => DerivationStep['group'],
): StepGroup<T>[] {
  const groups: StepGroup<T>[] = [];

  for (const step of steps) {
    const group = groupFor(step);
    const previous = groups.at(-1);

    if (group && previous?.id === group.id) {
      previous.steps.push(step);
    } else {
      groups.push({ id: group?.id ?? step.id, label: group?.label, steps: [step] });
    }
  }

  return groups;
}
