import { isRelation, numeric, operator, parse, ungroup, walk, type Expr } from './expression';
import { rationalTree } from './structure';
import { Rational } from './rational';
import { coefficients } from './polynomial';
import { conditionExpression } from './semantics';

export type Evaluation =
  | { state: 'resolved'; value: number; exact?: Rational }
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

export const emptyScope: EvaluationScope = { values: new Map(), blocked: new Map() };
export const unresolved = (reason: string): Evaluation => ({ state: 'unresolved', reason });

function quantity(value: number, exact?: Rational): Evaluation {
  if (!Number.isFinite(value)) {
    return { state: 'undefined', reason: 'No finite real value' };
  }
  return { state: 'resolved', value, exact };
}

const constants = new Map([['π', Math.PI], ['e', Math.E]]);

export function variables(expression: Expr): string[] {
  return [...new Set(walk(expression).flatMap(node =>
    node.kind === 'symbol' && !constants.has(node.value) ? [node.value] : []))];
}

export function assignment(expression: Expr) {
  const root = ungroup(expression);
  if (root.kind !== 'operation' || root.op !== '=') return;

  const left = ungroup(root.args[0]);
  const body = root.args[1];
  const right = ungroup(body);
  if (left.kind === 'symbol' && !constants.has(left.value) && !variables(body).includes(left.value)
    && !(right.kind === 'operation' && (isRelation(right.op) || right.op === '∨'))) {
    return { name: left.value, body, id: root.id };
  }
}

export function requiredVariables(expression: Expr, conditions: string[] = []): string[] {
  const body = assignment(expression)?.body ?? expression;
  const names = new Set(variables(body));
  for (const condition of conditions) {
    const guard = conditionExpression(condition);
    if (guard) variables(guard).forEach(name => names.add(name));
  }
  return [...names];
}

function evaluateOperation(op: string, args: Evaluation[]): Evaluation {
  const invalid = args.find(value => value.state === 'undefined');
  if (invalid) return invalid;

  if (['/', ':'].includes(op) && args[1].state === 'resolved' && args[1].value === 0
    && (!args[1].exact || args[1].exact.n === 0n)) {
    return { state: 'undefined', reason: 'Division by zero' };
  }

  const missing = args.find(value => value.state === 'unresolved');
  if (missing) return missing;
  if (op === 'group') return args[0];
  if (op === '∨' && args.every(value => value.state === 'truth')) {
    return { state: 'truth', value: args.some(value => value.value) };
  }

  if (!args.every(value => value.state === 'resolved')) return unresolved('Requires numerical operands');
  const [left, right] = args;
  if (isRelation(op)) {
    const difference = left.exact && right.exact ? left.exact.subtract(right.exact).n : left.value - right.value;
    let value = difference === 0 || difference === 0n;
    if (op === '<') value = difference < 0;
    if (op === '>') value = difference > 0;
    if (op === '<=' || op === '≤') value = difference <= 0;
    if (op === '>=' || op === '≥') value = difference >= 0;
    return { state: 'truth', value };
  }

  const definition = operator(op);
  const exact = args.map(arg => arg.exact);
  try {
    const result = exact.every(value => value !== undefined) ? definition?.exact?.(...exact) : undefined;
    if (result) return quantity(result.toNumber(), result);
  } catch (error) {
    if (op !== '^' || !(error instanceof RangeError) || error.message !== 'Unsupported exponent') {
      return { state: 'undefined', reason: error instanceof Error ? error.message : 'Undefined operation' };
    }
  }
  return quantity(definition?.numeric?.(...args.map(arg => arg.value)) ?? NaN);
}

export function evaluateStructure(expression: Expr, scope: EvaluationScope = emptyScope, conditions: string[] = []): StructureNode {
  const definition = assignment(expression);

  function visit(node: Expr): StructureNode {
    let result: Evaluation;
    const children = node.kind === 'operation' ? node.args.map(visit) : [];

    if (node.kind === 'number') {
      result = quantity(Number(node.value), Rational.decimal(node.value));
    } else if (node.kind === 'symbol') {
      const reason = scope.blocked.get(node.value);
      const constant = constants.get(node.value);
      result = reason ? unresolved(reason) : constant !== undefined ? quantity(constant)
        : scope.values.get(node.value) ?? unresolved('Missing ' + node.value);
    } else if (node.id === definition?.id) {
      result = children[1].result;
      children[0] = { ...children[0], result };
    } else {
      result = node.kind === 'operation'
        ? evaluateOperation(node.op, children.map(child => child.result))
        : unresolved('Unsupported expression');
    }

    return { expression: node, identity: node.id, result, children };
  }

  const tree = visit(expression);
  const guard = evaluateConditions(conditions, scope);
  if (guard?.state === 'undefined' || guard && tree.result.state === 'resolved') {
    return { ...tree, result: guard };
  }
  return tree;
}

function evaluateConditions(conditions: string[], scope: EvaluationScope): Evaluation | undefined {
  let missing: Evaluation | undefined;
  for (const condition of conditions) {
    const guard = conditionExpression(condition);
    if (!guard) continue;
    const { result } = evaluateStructure(guard, scope);
    if (result.state === 'undefined' || result.state === 'resolved' && (result.exact ? result.exact.n === 0n : result.value === 0)) {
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
  if (first.exact && second.exact) return first.exact.n === second.exact.n && first.exact.d === second.exact.d;
  if (!first.exact && !second.exact) return first.value === second.value;

  const exact = first.exact ?? second.exact!;
  const approximate = first.exact ? second.value : first.value;
  const limit = BigInt(Number.MAX_SAFE_INTEGER);
  return exact.n >= -limit && exact.n <= limit && exact.d <= limit && exact.toNumber() === approximate;
}

export function manualQuantity(source: string): Quantity | undefined {
  // Manual entries use the same operators and exact arithmetic as written expressions.
  const expression = parse(source, 'manual');
  const root = ungroup(expression);
  if (root.kind === 'operation' && (isRelation(root.op) || root.op === '∨')) return;
  const result = evaluateStructure(expression).result;
  return result.state === 'resolved' ? result : undefined;
}

export function spatialBindingExpression(expression: Expr): Expr {
  const node = ungroup(expression);
  const definition = assignment(node);
  if (definition && definition.name !== 'x') return definition.body;
  if (node.kind === 'operation' && node.op === '=') return { ...node, op: '-' };
  return node;
}

export function withParameters(scope: EvaluationScope, parameters: Record<string, number>): EvaluationScope {
  const values = new Map(scope.values);
  for (const [name, value] of Object.entries(parameters)) {
    if (!values.has(name) && Number.isFinite(value)) {
      const exact = Number.isSafeInteger(value) ? new Rational(BigInt(value)) : undefined;
      values.set(name, { state: 'resolved', value, exact });
    }
  }
  return { ...scope, values };
}

export function graphSampler(expression: Expr, conditions: string[], scope: EvaluationScope, parameters: Record<string, number>) {
  const curve = spatialBindingExpression(expression);
  const names = requiredVariables(curve, conditions).filter(name => name !== 'x');
  const environment = Object.create(null) as Record<string, number>;
  for (const name of names) {
    const value = scope.values.get(name)?.value ?? parameters[name];
    if (scope.blocked.has(name) || !Number.isFinite(value)) {
      return { sample: () => NaN, missing: scope.blocked.get(name) ?? 'Missing ' + name };
    }
    environment[name] = value;
  }

  const guards = conditions.flatMap(condition => {
    const guard = conditionExpression(condition);
    return guard ? [guard] : [];
  });
  function sample(x: number) {
    environment.x = x;
    if (guards.some(guard => {
      const value = numeric(guard, environment);
      return !Number.isFinite(value) || value === 0;
    })) return NaN;

    const value = numeric(curve, environment);
    return Number.isFinite(value) ? value : NaN;
  }

  function vertex(min: number, max: number) {
    try {
      const parameters = withParameters(scope, environment);
      const tree = replaceParameters(curve, parameters);
      const [, linear, quadratic] = coefficients(tree, 'x');
      if (!quadratic.n) return;

      const x = -linear.toNumber() / (2 * quadratic.toNumber());
      if (x < min || x > max) return;
      const y = sample(x);
      if (Number.isFinite(y) && Math.abs(y) <= 1e6) return y;
    } catch {
      // Non-polynomial graphs use the default vertical range.
    }
  }

  return { sample, vertex };

}

function replaceParameters(expression: Expr, scope: EvaluationScope): Expr {
  if (expression.kind === 'operation') {
    return { ...expression, args: expression.args.map(child => replaceParameters(child, scope)) };
  }
  if (expression.kind === 'symbol' && expression.value !== 'x') {
    const value = scope.values.get(expression.value)?.exact;
    if (value) {
      let index = 0;
      return rationalTree(value, () => expression.id + ':' + ++index, expression.id);
    }
  }
  return expression;
}
