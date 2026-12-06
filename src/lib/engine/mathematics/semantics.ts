import {
  exact,
  format,
  isRelation,
  parse,
  reverseRelation,
  ungroup,
  walk,
  type Expr,
} from './expression';
import { coefficients, compareSymbolic, symbolic, type Symbolic } from './polynomial';
import { type Rational } from './rational';
import { solveEquation } from './solve';
import { emptyScope, evaluateConditions, evaluateValue } from './evaluation';
import { sameExpression } from './structure';

type SemanticValue =
  | { kind: 'exact'; value: Rational }
  | { kind: 'solutions'; variable: string; set: 'finite' | 'none' | 'all'; values: string[] }
  | { kind: 'interval'; variable: string; boundary: string; comparison: string }
  | { kind: 'symbolic'; form: Symbolic }
  | { kind: 'approximate'; value: number; form: string }
  | { kind: 'undefined' | 'unsupported'; reason: string };

const cache = new WeakMap<Expr, SemanticValue>();

function relationResult(expression: Expr): SemanticValue | undefined {
  const node = ungroup(expression);
  if (node.kind !== 'operation' || (!isRelation(node.op) && node.op !== '∨')) return;
  const variables = [
    ...new Set(walk(node).flatMap((part) => (part.kind === 'symbol' ? [part.value] : []))),
  ];
  if (!variables.length && node.op === '=') {
    const [left, right] = node.args.map((part) => exact(part));
    if (left && right)
      return {
        kind: 'solutions',
        variable: '',
        set: left.subtract(right).n ? 'none' : 'all',
        values: [],
      };
  }
  const [variable] = variables;
  if (!variable || variables.length !== 1 || ['e', 'π'].includes(variable)) return;
  if (node.op === '∨') {
    const [left, right] = node.args.map(relationResult);
    if (left?.kind !== 'solutions' || right?.kind !== 'solutions' || left.variable !== right.variable)
      return;
    const values = [...new Set([...left.values, ...right.values])].sort();
    const set = left.set === 'all' || right.set === 'all' ? 'all' : values.length ? 'finite' : 'none';
    return { kind: 'solutions', variable, set, values };
  }
  if (node.op === '=') {
    const solutions = solveEquation(node, variable);
    const values =
      solutions.kind === 'finite'
        ? solutions.values.map((value) => exact(value)?.toString() ?? format(value)).sort()
        : [];
    return { kind: 'solutions', variable, set: solutions.kind, values };
  }

  const [constant, linear, quadratic] = coefficients({ ...node, op: '=' }, variable);
  if (quadratic.n || !linear.n) return;
  const token = node.op === '<=' ? '≤' : node.op === '>=' ? '≥' : node.op;
  return {
    kind: 'interval',
    variable,
    boundary: constant.negate().divide(linear).toString(),
    comparison: linear.n < 0n ? reverseRelation(token) : token,
  };
}

function compute(expression: Expr, solve: boolean): SemanticValue {
  try {
    const node = ungroup(expression);
    if (solve) {
      try {
        const relation = relationResult(node);
        if (relation) return relation;
      } catch {
        // Relations outside the solver can still have a symbolic projection.
      }
    }

    const direct = exact(node);
    if (direct) return { kind: 'exact', value: direct };
    if (node.kind !== 'operation' || !isRelation(node.op) || node.op === '=') {
      try {
        return { kind: 'symbolic', form: symbolic(node) };
      } catch (error) {
        if (error instanceof RangeError) throw error;
      }
    }

    const approximation = evaluateValue(node);
    if (approximation.state === 'resolved') {
      return { kind: 'approximate', value: approximation.value, form: format(node) };
    }
    if (approximation.state === 'undefined') return { kind: 'undefined', reason: approximation.reason };
    return { kind: 'unsupported', reason: 'No exact evaluation is available for this expression.' };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Evaluation failed.';
    const undefinedMath = /division by zero|nonnegative real|undefined/i.test(reason);
    return { kind: undefinedMath ? 'undefined' : 'unsupported', reason };
  }
}

export function semanticValue(expression: Expr): SemanticValue {
  let value = cache.get(expression);
  if (!value) {
    value = compute(expression, true);
    cache.set(expression, value);
  }
  return value;
}

const projectionCache = new WeakMap<Expr, SemanticValue>();

export function sameProjection(first: Expr | undefined, second: Expr | undefined): boolean {
  if (first === second) return true;
  if (!first || !second) return false;
  const resolve = (expression: Expr) => {
    let value = projectionCache.get(expression);
    if (!value) {
      value = compute(expression, false);
      projectionCache.set(expression, value);
    }
    return value;
  };

  const a = resolve(first);
  const b = resolve(second);
  if (a.kind === 'exact' && b.kind === 'exact')
    return a.value.n === b.value.n && a.value.d === b.value.d;
  if (a.kind === 'symbolic' && b.kind === 'symbolic') {
    try {
      const { sameValue, missingGuards, addedGuards } = compareSymbolic(a.form, b.form);
      return sameValue && !missingGuards && !addedGuards;
    } catch {
      return false;
    }
  }

  if (a.kind === 'undefined' && b.kind === 'undefined') return a.reason === b.reason;
  return sameExpression(first, second);
}

export function violatesConditions(conditions: string[]): boolean {
  return evaluateConditions(conditions, emptyScope)?.state === 'undefined';
}

export function semanticLabel(expression: Expr, conditions: string[] = []): string {
  if (violatesConditions(conditions)) return 'Undefined under the recorded conditions';
  const value = semanticValue(expression);
  if (value.kind === 'exact') return value.value.toString();
  if (value.kind === 'solutions') {
    if (value.set === 'all')
      return conditions.length ? 'All values satisfying the recorded conditions' : 'All real values';
    if (value.set === 'none') return 'No real solutions';
    const admissible = conditions.length
      ? value.values.filter((written) => {
          try {
            const result = evaluateValue(parse(written));
            if (result.state !== 'resolved') return true;
            const scope = { ...emptyScope, values: new Map([[value.variable, result]]) };
            return evaluateConditions(conditions, scope)?.state !== 'undefined';
          } catch {
            return true;
          }
        })
      : value.values;
    return admissible.length
      ? value.variable + ' = ' + admissible.join(', ')
      : 'No real solutions satisfying the recorded conditions';
  }
  if (value.kind === 'interval') return value.variable + ' ' + value.comparison + ' ' + value.boundary;
  if (value.kind === 'approximate') return '≈ ' + Number(value.value.toPrecision(10));
  if (value.kind === 'undefined') return value.reason;
  return '';
}
