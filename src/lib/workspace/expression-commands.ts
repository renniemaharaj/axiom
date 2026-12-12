import { actionsFor, traceRule, type RuleRequest } from '../engine/transformations/registry';
import type { UnitId } from '../engine/measurement/units';
import type { Expr } from '../engine/mathematics/expression';
import { branchOf, recordStep, type Derivation, type DerivationStep } from './derivations';

export function planExpressionAction(
  derivation: Derivation,
  base: string,
  line: number,
  request: RuleRequest,
): { step: DerivationStep; changes: DerivationStep['changes']; label: string | undefined } {
  const step = derivation.steps.find((entry) => entry.id === base);
  const expression = step?.expressions[line];
  if (!step || !expression) throw new Error('This solution step is unavailable.');
  const trace = traceRule(expression, request);
  const label =
    trace.length > 1
      ? (actionsFor(expression, request.source).find((offer) => offer.id === request.rule)?.name ??
        trace[0]?.label)
      : undefined;
  return { step, changes: trace.map((change) => ({ line, change })), label };
}

export function recordExpressionSteps(
  derivation: Derivation,
  base: string,
  changes: DerivationStep['changes'],
  branch: string | undefined,
  allocate: () => string,
  groupLabel?: string,
  replacement?: Expr[],
  unit?: UnitId,
): Derivation {
  const id = allocate();
  if (!groupLabel)
    return recordStep(derivation, base, id, changes, branch, undefined, replacement, { unit });
  const group = { id, label: groupLabel };
  let next = derivation;
  let parent = base;
  for (const entry of changes) {
    next = recordStep(next, parent, allocate(), [entry], branch, group, undefined, { unit });
    parent = next.head;
    branch = branchOf(next, parent).id;
  }
  return next;
}
