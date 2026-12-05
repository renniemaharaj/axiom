import { format, isRelation, parse, ungroup, walk, type Expr } from '../engine/mathematics/expression';
import { conditionExpression } from '../engine/mathematics/semantics';
import { copyTree, freshIdentities, replaceNodes } from '../engine/mathematics/structure';
import type { MathematicalChange } from '../engine/transformations/registry';
import type { Transformation } from '../engine/transformations/transform';

export interface DerivationStep {
  id: string;
  parent?: string;
  group?: { id: string; label: string };
  lineEdit?: boolean;
  expressions: Expr[];
  conditions: string[][];
  changes: { line: number; change: MathematicalChange }[];
}

export interface SolutionBranch {
  id: string;
  name: string;
  tip: string;
  parent?: string;
  fork?: string;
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
  branches?: SolutionBranch[];
  pins?: PinnedOutput[];
}

export function beginDerivation(expressions: Expr[]): Derivation {
  const root: DerivationStep = {
    id: 'original',
    expressions,
    conditions: expressions.map(() => []),
    changes: [],
  };
  return { head: root.id, steps: [root] };
}

export function stepAt(derivation: Derivation, id = derivation.head): DerivationStep {
  return derivation.steps.find(step => step.id === id)
    ?? derivation.steps.find(step => step.id === derivation.head)
    ?? derivation.steps[0];
}

export function stepPath(derivation: Derivation, tip = derivation.head): DerivationStep[] {
  const path: DerivationStep[] = [];
  let step: DerivationStep | undefined = stepAt(derivation, tip);
  const steps = new Map(derivation.steps.map(entry => [entry.id, entry]));

  while (step) {
    path.push(step);
    step = step.parent ? steps.get(step.parent) : undefined;
  }

  return path.reverse();
}

function updateConditions(previous: string[], change: MathematicalChange): string[] {
  const request = change.request;
  let conditions = previous;
  if (request?.rule === 'substitute' && request.argument) {
    const selected = walk(change.before).find(node => node.id === request.source);
    if (selected?.kind === 'symbol') {
      const replacement = parse(request.argument);
      conditions = previous.map(condition => {
        const guard = conditionExpression(condition);
        if (!guard) return condition;
        const allocate = freshIdentities(guard, 'domain');
        const substitutions = walk(guard).flatMap(node => node.kind === 'symbol' && node.value === selected.value
          ? [[node.id, copyTree(replacement, allocate)] as const] : []);
        return format(replaceNodes(guard, new Map(substitutions))) + ' ≠ 0';
      });
    }
  }
  return [...new Set([...conditions, ...change.conditions])];
}

export const mainBranch = 'main';

export function solutionBranches(derivation: Derivation): SolutionBranch[] {
  if (derivation.branches) return derivation.branches;
  const main: SolutionBranch = { id: mainBranch, name: 'Main', tip: derivation.steps[0].id, color: 0 };
  const branches: SolutionBranch[] = [main];
  const owners = new Map([[main.tip, main]]);
  for (const step of derivation.steps.slice(1)) {
    const parent = owners.get(step.parent!)!;
    let branch = parent;
    if (parent.tip !== step.parent) {
      branch = {
        id: step.id, name: 'Branch ' + branches.length, tip: step.id,
        parent: parent.id, fork: step.parent, color: branches.length,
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
  return branches.find(branch => ownedSteps(derivation, branch).some(entry => entry.id === step)) ?? branches[0];
}

export function ownedSteps(derivation: Derivation, branch: SolutionBranch): DerivationStep[] {
  const path = stepPath(derivation, branch.tip);
  return branch.fork ? path.slice(path.findIndex(step => step.id === branch.fork) + 1) : path;
}

export function branchOrder(derivation: Derivation): SolutionBranch[] {
  const branches = solutionBranches(derivation);
  const visit = (parent?: string): SolutionBranch[] => branches
    .filter(branch => branch.parent === parent)
    .flatMap(branch => [branch, ...visit(branch.id)]);
  return visit();
}

export const branchColor = (color: number) => `hsl(${(254 + color * 137.508) % 360} 62% 55%)`;
export const branchOutput = (id: string) => 'branch:' + id;
export const pinOutput = (id: string) => 'pin:' + id;

export function recordStep(
  derivation: Derivation, base: string, id: string, changes: DerivationStep['changes'],
  activeBranch?: string, group?: DerivationStep['group'], replacement?: Expr[],
): Derivation {
  const parent = derivation.steps.find(step => step.id === base);
  if (!parent || derivation.steps.some(step => step.id === id)) throw new Error('This solution step is no longer available.');

  const expressions = (replacement ?? parent.expressions).slice();
  const conditions = replacement ? replacement.map((expression, line) => {
    const previous = parent.expressions[line];
    return previous && format(previous) === format(expression) ? parent.conditions[line] : [];
  }) : parent.conditions.slice();
  for (const { line, change } of changes) {
    if (parent.expressions[line] !== change.before) throw new Error('The mathematical expression changed. Select the element again.');
    expressions[line] = change.after;
    conditions[line] = updateConditions(conditions[line], change);
  }

  if (!changes.length || !replacement && changes.every(({ change }) => format(change.before) === format(change.after))) return derivation;
  const existing = derivation.steps.find(step => step.parent === base && step.changes.length === changes.length
    && (!replacement || step.expressions.length === replacement.length
      && step.expressions.every((expression, line) => format(expression) === format(replacement[line])))
    && step.changes.every(({ line, change }, index) => line === changes[index].line
      && change.rule === changes[index].change.rule && format(change.after) === format(changes[index].change.after)
      && change.conditions.join('|') === changes[index].change.conditions.join('|')));
  if (existing) return { ...derivation, head: existing.id };

  const branches = solutionBranches(derivation);
  const selected = branches.find(branch => branch.id === activeBranch);
  const owner = selected && ownedSteps(derivation, selected).some(step => step.id === base)
    ? selected : branchOf(derivation, base);
  const updated = owner.tip === base
    ? branches.map(branch => branch.id === owner.id ? { ...branch, tip: id } : branch)
    : [...branches, { id, name: 'Branch ' + branches.length, tip: id, parent: owner.id, fork: base, color: branches.length }];
  const entry: DerivationStep = { id, parent: parent.id, expressions, conditions, changes, group, lineEdit: replacement ? true : undefined };
  return { ...derivation, head: id, steps: [...derivation.steps, entry], branches: updated };
}

export function legacyChange(change: Transformation, rule: string, modification = false): MathematicalChange {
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

export function projectionAnchor(derivation: Derivation | undefined, line: number, tip?: string) {
  if (!derivation) return;
  const path = stepPath(derivation, tip);
  let step = path[0];
  let preservesExpression = true;

  for (const descendant of path.slice(1)) {
    if (descendant.lineEdit) {
      step = descendant;
      preservesExpression = true;
      continue;
    }
    const change = descendant.changes.find(entry => entry.line === line)?.change;
    if (!change) continue;
    if (change.proof === 'solution-set') {
      preservesExpression = false;
    } else if (change.proof !== 'equivalent' && change.proof !== 'conditional') {
      step = descendant;
      preservesExpression = true;
    }
  }

  if (step.expressions[line]) return { expression: step.expressions[line], conditions: step.conditions[line], preservesExpression };
}

export const stepLabel = (step: DerivationStep) => step.changes.map(({ change }) => change.label).join(', ') || 'Original expression';
export const stepText = (step: DerivationStep) => step.expressions.map(line => format(line)).join(' • ');
