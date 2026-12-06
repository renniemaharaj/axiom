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
import {
  inverseSpecialAngle,
  isAngleUnit,
  isTrig,
  specialTrig,
  type AngleUnit,
  type TrigFunction,
} from './trigonometry';
import { one, Rational } from './rational';
import { conditionExpression, conditionKind } from './constraints';
import { binaryUnits, conversionFactor, findUnit, unitFor, type UnitId } from '../measurement/units';
import { required } from '../../invariant';

export type Evaluation =
  | {
      state: 'resolved';
      value: number;
      symbolicExact?: string | undefined;
      piMultiple?: Rational | undefined;
      exact?: Rational | undefined;
      unit?: UnitId | undefined;
    }
  | { state: 'truth'; value: boolean }
  | { state: 'unresolved' | 'undefined'; reason: string };

export type Quantity = Extract<Evaluation, { state: 'resolved' }>;

export interface StructureNode {
  expression: Expr;
  identity: string;
  result: Evaluation;
  children: StructureNode[];
}

export interface SymbolicQuantity {
  magnitude: Expr;
  conditions: string[];
  unit: UnitId;
}

export interface EvaluationScope {
  angleMode?: AngleUnit | undefined;
  allowInverseRoundoff?: boolean | undefined;
  symbolic?: ReadonlyMap<string, SymbolicQuantity>;
  invalid?: ReadonlyMap<string, string>;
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

function piQuantity(coefficient: Rational): Quantity {
  if (coefficient.n === 0n) return { state: 'resolved', value: 0, exact: coefficient };
  const symbolicExact = coefficient.compare(one) === 0 ? 'π' : '(' + coefficient.toString() + ')*π';
  return {
    state: 'resolved',
    value: coefficient.toNumber() * Math.PI,
    piMultiple: coefficient,
    symbolicExact,
  };
}

function evaluatePiOperation(op: string, first?: Quantity, second?: Quantity): Evaluation | undefined {
  const left = first?.piMultiple;
  const right = second?.piMultiple;
  if (!left && !right) return;
  if (left && right) {
    if (op === '+') return piQuantity(left.add(right));
    if (op === '-') return piQuantity(left.subtract(right));
    if (op === '/' || op === ':') {
      const ratio = left.divide(right);
      return quantity(ratio.toNumber(), ratio);
    }
  }
  if (left) {
    if (op === 'neg') return piQuantity(left.negate());
    if (op === 'abs') return piQuantity(left.n < 0n ? left.negate() : left);
    if (second?.exact && ['*', '·'].includes(op)) return piQuantity(left.multiply(second.exact));
    if (second?.exact && ['/', ':'].includes(op)) return piQuantity(left.divide(second.exact));
  }
  if (right && first?.exact && ['*', '·'].includes(op)) return piQuantity(first.exact.multiply(right));
  return;
}

function evaluateScalarOperation(op: string, args: Evaluation[]): Evaluation {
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
      left.exact && right.exact ? left.exact.compare(right.exact) : left.value - right.value;
    let value = difference === 0;
    if (op === '<') value = difference < 0;
    if (op === '>') value = difference > 0;
    if (op === '<=' || op === '≤') value = difference <= 0;
    if (op === '>=' || op === '≥') value = difference >= 0;
    return { state: 'truth', value };
  }

  const pi = evaluatePiOperation(op, left, right);
  if (pi && (pi.state !== 'resolved' || Number.isFinite(pi.value))) return pi;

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

export function convertQuantity(value: Quantity, unit: UnitId): Evaluation {
  const from = required(findUnit(value.unit ?? '1'), 'Unregistered measurement unit');
  const to = required(findUnit(unit), 'Unregistered measurement unit');
  if (isAngleUnit(from.id) && isAngleUnit(to.id)) {
    if (from.id === to.id) return value;
    const halfTurn = new Rational(180n);
    if (to.id === 'deg' && value.piMultiple) {
      const exact = value.piMultiple.multiply(halfTurn);
      return { state: 'resolved', value: exact.toNumber(), exact, unit };
    }
    if (to.id === 'rad' && value.exact) {
      return { ...piQuantity(value.exact.divide(halfTurn)), unit };
    }
    const number = value.value * (to.id === 'deg' ? 180 / Math.PI : Math.PI / 180);
    const result = quantity(number);
    return result.state === 'resolved' ? { ...result, unit } : result;
  }
  if (from.id === to.id) return value;
  const factor = conversionFactor(from, to);
  const exact = value.exact?.multiply(factor);
  const result = quantity(exact?.toNumber() ?? value.value * factor.toNumber(), exact);
  return result.state === 'resolved' ? { ...result, unit } : result;
}

function trigonometricValue(
  op: TrigFunction,
  operand: Quantity,
  mode: AngleUnit,
  allowInverseRoundoff: boolean,
): Evaluation {
  const unit = operand.unit;
  if (op === 'arcsin' || op === 'arccos' || op === 'arctan') {
    if (unit && unit !== '1')
      return { state: 'undefined', reason: 'Inverse trigonometry requires a unitless ratio' };
    const approximateBoundary =
      op !== 'arctan' &&
      allowInverseRoundoff &&
      !operand.exact &&
      Math.abs(operand.value) > 1 &&
      Math.abs(operand.value) <= 1 + 8 * Number.EPSILON;
    const ratio = approximateBoundary ? Math.sign(operand.value) : operand.value;
    if (
      op !== 'arctan' &&
      (operand.exact
        ? operand.exact.n > operand.exact.d || operand.exact.n < -operand.exact.d
        : Math.abs(ratio) > 1)
    ) {
      return { state: 'undefined', reason: op + ' requires a value from −1 to 1' };
    }
    const special = inverseSpecialAngle(op, ratio);
    if (special !== undefined) {
      if (mode === 'deg')
        return { state: 'resolved', value: special, exact: new Rational(BigInt(special)), unit: mode };
      return { ...piQuantity(new Rational(BigInt(special), 180n)), unit: mode };
    }
    const inverse = op === 'arcsin' ? Math.asin : op === 'arccos' ? Math.acos : Math.atan;
    const radians = inverse(ratio);
    return {
      state: 'resolved',
      value: mode === 'deg' ? (radians * 180) / Math.PI : radians,
      unit: mode,
    };
  }

  if (unit && unit !== '1' && !isAngleUnit(unit))
    return { state: 'undefined', reason: 'Trigonometry requires an angle' };
  const input = isAngleUnit(unit) ? unit : mode;
  const rationalDegrees =
    input === 'deg'
      ? operand.exact
      : (operand.piMultiple?.multiply(new Rational(180n)) ??
        (operand.exact?.n === 0n ? operand.exact : undefined));
  const exactDegrees =
    rationalDegrees && new Rational(rationalDegrees.n % (360n * rationalDegrees.d), rationalDegrees.d);
  const degrees = exactDegrees && exactDegrees.d === 1n ? Number(exactDegrees.n) : undefined;
  const radians =
    input === 'deg'
      ? ((exactDegrees?.toNumber() ?? operand.value % 360) * Math.PI) / 180
      : operand.value;
  const undefinedTangent =
    degrees === undefined ? Math.abs(Math.cos(radians)) <= Number.EPSILON : (degrees - 90) % 180 === 0;
  if (op === 'tan' && undefinedTangent) {
    return { state: 'undefined', reason: 'Tangent is undefined at this angle' };
  }
  const special = degrees === undefined ? undefined : specialTrig(op, degrees);
  if (special) {
    const result = evaluateValue(parse(special, 'trig-special'));
    if (result.state === 'resolved') return { ...result, symbolicExact: special };
  }
  return quantity(Math[op](radians));
}

function evaluateOperation(
  op: string,
  args: Evaluation[],
  mode: AngleUnit,
  allowInverseRoundoff: boolean,
): Evaluation {
  const operand = args[0];
  if (operand?.state === 'resolved') {
    if (isTrig(op)) return trigonometricValue(op, operand, mode, allowInverseRoundoff);
    if (op === '°' || op === 'rad' || op === 'angle') {
      const unit = op === 'angle' ? mode : op === '°' ? 'deg' : 'rad';
      if (isAngleUnit(operand.unit)) return convertQuantity(operand, unit);
      if (!operand.unit || operand.unit === '1') return { ...operand, unit };
      return { state: 'undefined', reason: 'Angle units require an angle or a unitless value' };
    }
  }

  if (
    !args.every((arg) => arg.state === 'resolved') ||
    !args.some((arg) => arg.unit && arg.unit !== '1')
  ) {
    return evaluateScalarOperation(op, args);
  }

  const [left, right] = args;
  if (!left) return unresolved('Missing measured operand');
  const first = required(findUnit(left.unit ?? '1'), 'Unregistered measurement unit');
  const second = required(findUnit(right?.unit ?? '1'), 'Unregistered measurement unit');
  const incompatible = { state: 'undefined', reason: 'Incompatible measurement dimensions' } as const;

  if (op === 'group') return left;
  const addition = op === '+' || op === '-' || isRelation(op);
  const multiplication = op === '·' || op === '*';
  const division = op === '/' || op === ':';
  let operands: Evaluation[] = args;
  let unit = first.id;
  if (addition || multiplication || division) {
    if (!right) return incompatible;
    try {
      const plan = binaryUnits(addition ? 'add' : multiplication ? 'multiply' : 'divide', first, second);
      operands = [convertQuantity(left, plan.left), convertQuantity(right, plan.right)];
      unit = plan.result;
    } catch {
      return incompatible;
    }
  } else if ((op === '^' || op === 'sqrt') && !isAngleUnit(first.id)) {
    const dimension = first.dimension * (op === 'sqrt' ? 0.5 : (right?.value ?? NaN));
    if (second.dimension || (dimension !== 0 && dimension !== 1 && dimension !== 2 && dimension !== 3)) {
      return incompatible;
    }
    const base = first.base ?? 'm';
    operands = [convertQuantity(left, unitFor(base, first.dimension)), ...args.slice(1)];
    unit = unitFor(base, dimension);
  } else if (op !== 'neg' && op !== 'abs' && op !== '%') {
    return incompatible;
  }

  const result = evaluateScalarOperation(op, operands);
  return result.state === 'resolved' && unit !== '1' ? { ...result, unit } : result;
}

function evaluateNode(
  node: Expr,
  scope: EvaluationScope,
  children: Evaluation[],
  definitionId?: string,
): Evaluation {
  if (node.kind === 'number') return quantity(Number(node.value), Rational.decimal(node.value));
  if (node.kind === 'symbol') {
    const invalid = scope.invalid?.get(node.value);
    if (invalid) return { state: 'undefined', reason: invalid };
    const reason = scope.blocked.get(node.value);
    if (reason) return unresolved(reason);
    const constant = constants.get(node.value);
    if (constant !== undefined) return node.value === 'π' ? piQuantity(one) : quantity(constant);
    const value = scope.values.get(node.value);
    if (value) return value;
    const symbolic = scope.symbolic?.get(node.value);
    if (symbolic) {
      const blocked = new Map(scope.blocked);
      blocked.set(node.value, 'Circular symbolic measurement dependency');
      const result = evaluateStructure(
        symbolic.magnitude,
        { ...scope, blocked },
        symbolic.conditions,
      ).result;
      if (result.state === 'resolved') return { ...result, unit: symbolic.unit };
      return result;
    }
    return unresolved('Missing ' + node.value);
  }
  if (node.id === definitionId) return children[1] ?? unresolved('Missing assignment value');
  return evaluateOperation(node.op, children, scope.angleMode ?? 'rad', !!scope.allowInverseRoundoff);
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
    const kind = conditionKind(condition, conditions);
    if (
      result.state === 'undefined' ||
      (kind === 'predicate' &&
        (result.state === 'resolved' || (result.state === 'truth' && !result.value))) ||
      (kind === 'integer' &&
        result.state === 'resolved' &&
        (result.exact ? result.exact.d !== 1n : !Number.isSafeInteger(result.value))) ||
      (kind === 'nonzero' &&
        result.state === 'resolved' &&
        (result.exact ? result.exact.n === 0n : result.value === 0))
    ) {
      return { state: 'undefined', reason: 'Undefined under the recorded conditions' };
    }
    if (result.state === 'unresolved') missing = result;
  }
  return missing;
}

export function evaluationLabel(result: Evaluation): string {
  if (result.state === 'resolved') {
    const magnitude =
      result.exact?.toString() ?? result.symbolicExact ?? '≈ ' + Number(result.value.toPrecision(10));
    return result.unit && result.unit !== '1' ? magnitude + ' ' + result.unit : magnitude;
  }
  if (result.state === 'truth') return result.value ? 'True' : 'False';
  return result.reason;
}

export function sameQuantity(first: Quantity, second: Quantity): boolean {
  const from = findUnit(second.unit ?? '1');
  const to = findUnit(first.unit ?? '1');
  if (!from || !to || from.dimension !== to.dimension) return false;
  if (from.id !== to.id) {
    const converted = convertQuantity(second, to.id);
    return converted.state === 'resolved' && sameQuantity(first, converted);
  }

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
