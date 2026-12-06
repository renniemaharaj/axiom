import { binaryOperands, decimalShiftPlaces, tryExact, type Expr } from './expression';
import { indexExpression, operation, product } from './structure';

export type ShiftDirection = 'left' | 'right';
const operators = { left: '<<', right: '>>' } as const;

export function shiftExpression(
  id: string,
  direction: ShiftDirection,
  working: Expr,
  count: Expr,
): Expr {
  return direction === 'left'
    ? operation(id, operators.left, working, count)
    : operation(id, operators.right, count, working);
}

export function pendingShift(
  node: Expr,
): { working: Expr; count: Expr; direction: ShiftDirection; places: number } | undefined {
  if (node.kind !== 'operation' || !['<<', '>>'].includes(node.op)) return;
  const direction: ShiftDirection = node.op === '<<' ? 'left' : 'right';
  const operands = binaryOperands(node);
  const working = operands[direction === 'left' ? 0 : 1];
  const count = operands[direction === 'left' ? 1 : 0];

  const value = tryExact(count);
  const places = value && decimalShiftPlaces(value);
  return places === undefined ? undefined : { working, count, direction, places };
}

export function multiplicativeScope(root: Expr, node: Expr, throughPending = false): Expr {
  const index = indexExpression(root);
  let scope = node;
  let parent = index.get(scope.id)?.parent;
  while (parent) {
    const sameProduct = product(parent) || ['group', 'neg'].includes(parent.op);
    const inPendingValue = throughPending && pendingShift(parent)?.working.id === scope.id;
    if (!sameProduct && !inPendingValue) break;
    scope = parent;
    parent = index.get(scope.id)?.parent;
  }
  return scope;
}

export function withinShiftScope(working: Expr, eligible: (node: Expr) => boolean): Expr[] {
  const direct = eligible(working) ? [working] : [];
  if (working.kind !== 'operation') return direct;
  const pending = pendingShift(working);
  if (pending) return withinShiftScope(pending.working, eligible);
  if (product(working))
    return [...working.args.flatMap((node) => withinShiftScope(node, eligible)), ...direct];
  if (['group', 'neg'].includes(working.op)) return withinShiftScope(working.args[0], eligible);

  // Scaling a fraction can scale its numerator without crossing its nonzero denominator.
  if (['/', ':'].includes(working.op))
    return [...direct, ...withinShiftScope(working.args[0], eligible)];
  return direct;
}
