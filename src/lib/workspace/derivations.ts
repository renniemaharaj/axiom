import { format, isRelation, parse, ungroup, walk, type Expr } from '../engine/mathematics/expression';
import { conditionExpression } from '../engine/mathematics/semantics';
import { copyTree, freshIdentities, replaceNodes } from '../engine/mathematics/structure';
import type { MathematicalChange } from '../engine/transformations/registry';
import type { Transformation } from '../engine/transformations/transform';

export interface DerivationStep {
  id: string;
  parent?: string;
  expressions: Expr[];
  conditions: string[][];
  changes: { line: number; change: MathematicalChange }[];
}

export interface Derivation {
  head: string;
  steps: DerivationStep[];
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

export function recordStep(
  derivation: Derivation, base: string, id: string, changes: DerivationStep['changes'],
): Derivation {
  const parent = derivation.steps.find(step => step.id === base);
  if (!parent || derivation.steps.some(step => step.id === id)) throw new Error('This solution step is no longer available.');

  const expressions = parent.expressions.slice();
  const conditions = parent.conditions.slice();
  for (const { line, change } of changes) {
    if (expressions[line] !== change.before) throw new Error('The mathematical expression changed. Select the element again.');
    expressions[line] = change.after;
    conditions[line] = updateConditions(conditions[line], change);
  }

  const entry: DerivationStep = { id, parent: parent.id, expressions, conditions, changes };
  return { head: id, steps: [...derivation.steps, entry] };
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

export function projectionAnchor(derivation: Derivation | undefined, line: number) {
  if (!derivation) return;
  const path = stepPath(derivation);
  let step = path[0];
  let preservesExpression = true;

  for (const descendant of path.slice(1)) {
    const change = descendant.changes.find(entry => entry.line === line)?.change;
    if (!change) continue;
    if (change.proof === 'solution-set') {
      preservesExpression = false;
    } else if (change.proof !== 'equivalent' && change.proof !== 'conditional') {
      step = descendant;
      preservesExpression = true;
    }
  }

  return { expression: step.expressions[line], conditions: step.conditions[line], preservesExpression };
}

export const stepLabel = (step: DerivationStep) => step.changes.map(({ change }) => change.label).join(', ') || 'Original expression';
export const stepText = (step: DerivationStep) => step.expressions.map(line => format(line)).join(' • ');
