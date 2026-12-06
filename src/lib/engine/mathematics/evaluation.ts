import {
  binaryOperands,
  isRelation,
  numericOperation,
  operator,
  parse,
  ungroup,
  walk,
  type Expr,
} from './expression';
import { Rational } from './rational';
import { conditionExpression } from './constraints';

export type Evaluation =
  | { state: 'resolved'; value: number; exact?: Rational | undefined }
  | { state: 'truth'; value: boolean }
  | { state: 'unresolved' | 'undefined'; reason: string };

export type Quantity = Extract<Evaluation, { state: 'resolved' }>;

export interface StructureNode {
  expression: Expr;
  identity: string;
  result: Evaluation;
  children: StructureNode[];
}

export interface EvaluationScope {
  values: ReadonlyMap<string, Quantity>;
  blocked: ReadonlyMap<string, string>;
}

export const emptyScope: EvaluationScope = {
  values: new Map<string, Quantity>(),
  blocked: new Map<string, string>(),
};
export const unresolved = (reason: string): Evaluation => ({ state: 'unresolved', reason });

function quantity(value: number, exact?: Rational): Evaluation {
  if (!Number.isFinite(value)) {
    return { state: 'undefined', reason: 'No finite real value' };
  }
  return { state: 'resolved', value, exact };
}

const constants = new Map([
  ['π', Math.PI],
  ['e', Math.E],
]);

export function variables(expression: Expr): string[] {
  return [
    ...new Set(
      walk(expression).flatMap((node) =>
        node.kind === 'symbol' && !constants.has(node.value) ? [node.value] : [],
      ),
    ),
  ];
}

export function assignment(expression: Expr): { name: string; body: Expr; id: string } | undefined {
  const root = ungroup(expression);
  if (root.kind !== 'operation' || root.op !== '=') return;

  const [target, body] = binaryOperands(root);
  const left = ungroup(target);
  const right = ungroup(body);
  if (
    left.kind === 'symbol' &&
    !constants.has(left.value) &&
    !variables(body).includes(left.value) &&
    !(right.kind === 'operation' && (isRelation(right.op) || right.op === '∨'))
  ) {
    return { name: left.value, body, id: root.id };
  }
  return undefined;
}

export function requiredVariables(expression: Expr, conditions: readonly string[] = []): string[] {
  const body = assignment(expression)?.body ?? expression;
  const names = new Set(variables(body));
  for (const condition of conditions) {
    const guard = conditionExpression(condition, conditions);
    if (guard) variables(guard).forEach((name) => names.add(name));
  }
  return [...names];
}

function evaluateOperation(op: string, args: Evaluation[]): Evaluation {
  const invalid = args.find((value) => value.state === 'undefined');
  if (invalid) return invalid;

  const divisor = args[1];
  if (
    ['/', ':'].includes(op) &&
    divisor?.state === 'resolved' &&
    divisor.value === 0 &&
    (!divisor.exact || divisor.exact.n === 0n)
  ) {
    return { state: 'undefined', reason: 'Division by zero' };
  }

  const missing = args.find((value) => value.state === 'unresolved');
  if (missing) return missing;
  if (op === 'group') return args[0] ?? unresolved('Missing grouped operand');
  if (op === '∨' && args.every((value) => value.state === 'truth')) {
    return { state: 'truth', value: args.some((value) => value.value) };
  }

  if (!args.every((value) => value.state === 'resolved'))
    return unresolved('Requires numerical operands');
  const [left, right] = args;
  if (isRelation(op)) {
    if (!left || !right) return unresolved('Requires two relation operands');
    const difference =
      left.exact && right.exact ? left.exact.subtract(right.exact).n : left.value - right.value;
    let value = difference === 0 || difference === 0n;
    if (op === '<') value = difference < 0;
    if (op === '>') value = difference > 0;
    if (op === '<=' || op === '≤') value = difference <= 0;
    if (op === '>=' || op === '≥') value = difference >= 0;
    return { state: 'truth', value };
  }

  const definition = operator(op);
  const exact = args.map((arg) => arg.exact);
  try {
    const result = exact.every((value) => value !== undefined)
      ? definition?.exact?.(...exact)
      : undefined;
    if (result) return quantity(result.toNumber(), result);
  } catch (error) {
    if (op !== '^' || !(error instanceof RangeError) || error.message !== 'Unsupported exponent') {
      return {
        state: 'undefined',
        reason: error instanceof Error ? error.message : 'Undefined operation',
      };
    }
  }
  return quantity(
    numericOperation(
      op,
      args.map((arg) => arg.value),
    ),
  );
}

function evaluateNode(
  node: Expr,
  scope: EvaluationScope,
  children: Evaluation[],
  definitionId?: string,
): Evaluation {
  if (node.kind === 'number') return quantity(Number(node.value), Rational.decimal(node.value));
  if (node.kind === 'symbol') {
    const reason = scope.blocked.get(node.value);
    if (reason) return unresolved(reason);
    const constant = constants.get(node.value);
    if (constant !== undefined) return quantity(constant);
    return scope.values.get(node.value) ?? unresolved('Missing ' + node.value);
  }
  if (node.id === definitionId) return children[1] ?? unresolved('Missing assignment value');
  return evaluateOperation(node.op, children);
}

export function evaluateValue(expression: Expr, scope: EvaluationScope = emptyScope): Evaluation {
  const definitionId = assignment(expression)?.id;
  function visit(node: Expr): Evaluation {
    const children = node.kind === 'operation' ? node.args.map(visit) : [];
    return evaluateNode(node, scope, children, definitionId);
  }
  return visit(expression);
}

export function evaluateStructure(
  expression: Expr,
  scope: EvaluationScope = emptyScope,
  conditions: readonly string[] = [],
): StructureNode {
  const definitionId = assignment(expression)?.id;
  function visit(node: Expr): StructureNode {
    const children = node.kind === 'operation' ? node.args.map(visit) : [];
    const result = evaluateNode(
      node,
      scope,
      children.map((child) => child.result),
      definitionId,
    );
    const target = children[0];
    if (node.id === definitionId && target) children[0] = { ...target, result };
    return { expression: node, identity: node.id, result, children };
  }

  const tree = visit(expression);
  const guard = evaluateConditions(conditions, scope);
  if (
    guard?.state === 'undefined' ||
    (guard && (tree.result.state === 'resolved' || tree.result.state === 'truth'))
  ) {
    return { ...tree, result: guard };
  }
  return tree;
}

export function evaluateConditions(
  conditions: readonly string[],
  scope: EvaluationScope,
): Evaluation | undefined {
  let missing: Evaluation | undefined;
  for (const condition of conditions) {
    const guard = conditionExpression(condition, conditions);
    if (!guard) continue;
    const result = evaluateValue(guard, scope);
    if (
      result.state === 'undefined' ||
      (result.state === 'resolved' && (result.exact ? result.exact.n === 0n : result.value === 0))
    ) {
      return { state: 'undefined', reason: 'Undefined under the recorded conditions' };
    }
    if (result.state === 'unresolved') missing = result;
  }
  return missing;
}

export function evaluationLabel(result: Evaluation): string {
  if (result.state === 'resolved') {
    return result.exact?.toString() ?? '≈ ' + Number(result.value.toPrecision(10));
  }
  if (result.state === 'truth') return result.value ? 'True' : 'False';
  return result.reason;
}

export function sameQuantity(first: Quantity, second: Quantity): boolean {
  if (first.exact && second.exact)
    return first.exact.n === second.exact.n && first.exact.d === second.exact.d;
  const exact = first.exact ?? second.exact;
  if (!exact) return first.value === second.value;
  const approximate = first.exact ? second.value : first.value;
  const limit = BigInt(Number.MAX_SAFE_INTEGER);
  return exact.n >= -limit && exact.n <= limit && exact.d <= limit && exact.toNumber() === approximate;
}

export function manualQuantity(source: string): Quantity | undefined {
  // Manual entries use the same operators and exact arithmetic as written expressions.
  const expression = parse(source, 'manual');
  const root = ungroup(expression);
  if (root.kind === 'operation' && (isRelation(root.op) || root.op === '∨')) return;
  const result = evaluateValue(expression);
  return result.state === 'resolved' ? result : undefined;
}

export function spatialBindingExpression(expression: Expr): Expr {
  const node = ungroup(expression);
  const definition = assignment(node);
  if (definition && definition.name !== 'x') return definition.body;
  if (node.kind === 'operation' && node.op === '=') return { ...node, op: '-' };
  return node;
}

export function withParameters(
  scope: EvaluationScope,
  parameters: Record<string, number>,
): EvaluationScope {
  const values = new Map(scope.values);
  for (const [name, value] of Object.entries(parameters)) {
    if (!values.has(name) && Number.isFinite(value)) {
      values.set(name, parameterQuantity(value));
    }
  }
  return { ...scope, values };
}

export function parameterQuantity(value: number): Quantity {
  const exact = Number.isSafeInteger(value) ? new Rational(BigInt(value)) : undefined;
  return { state: 'resolved', value, exact };
}
