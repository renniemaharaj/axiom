import {
  binaryOperands,
  exact,
  format,
  isRelation,
  parse,
  ungroup,
  walk,
  type Expr,
} from '../mathematics/expression';
import { coefficients, compareSymbolic, expandedPolynomial, symbolic } from '../mathematics/polynomial';
import { rationalQuadraticRoots, solveEquation } from '../mathematics/solve';
import { Rational } from '../mathematics/rational';
import {
  copyTree,
  freshIdentities,
  operation,
  operationChain,
  product,
  rationalTree,
  replaceNodes,
  sameExpression,
  substituteSymbols,
} from '../mathematics/structure';

export type Validity = 'valid' | 'invalid' | 'unverified';
export interface Verdict {
  status: Validity;
  reason: string;
}
export interface Correspondence {
  from: string;
  to: string;
}
export interface Transformation {
  label: string;
  before: Expr;
  after: Expr;
  verdict: Verdict;
  provenance: Correspondence[];
}

function equation(expression: Expr): boolean {
  const math = ungroup(expression);
  return math.kind === 'operation' && math.op === '=';
}

export function verify(before: Expr, after: Expr): Verdict {
  if (equation(before) !== equation(after)) {
    return {
      status: 'invalid',
      reason: 'An equation and an expression describe different mathematical objects.',
    };
  }

  try {
    const a = symbolic(before);
    const b = symbolic(after);
    const proportional = equation(before);
    const { sameValue, missingGuards, addedGuards } = compareSymbolic(a, b, proportional);

    if (!sameValue) {
      return {
        status: proportional ? 'unverified' : 'invalid',
        reason: proportional
          ? 'The equation equivalence could not be proved.'
          : 'The expressions are not equivalent.',
      };
    }

    if (missingGuards || addedGuards) {
      return {
        status: missingGuards && addedGuards ? 'unverified' : 'invalid',
        reason:
          'The denominator or power restrictions changed. Preserve the original domain explicitly.',
      };
    }

    return {
      status: 'valid',
      reason: a.guards.size
        ? 'Equivalent on the same restricted domain.'
        : 'Verified by exact symbolic arithmetic.',
    };
  } catch (error) {
    if (error instanceof RangeError) return { status: 'invalid', reason: error.message };
    if (sameExpression(before, after))
      return { status: 'valid', reason: 'The expression is unchanged.' };
    return {
      status: 'unverified',
      reason: error instanceof Error ? error.message : 'Unable to prove equivalence.',
    };
  }
}

function identityKey(expression: Expr): string {
  if (expression.kind === 'operation') {
    const op = expression.op === '·' ? '*' : expression.op;
    return `op:${op}`;
  }

  return `${expression.kind}:${expression.value}`;
}

export function retainIdentities(
  before: Expr,
  proposed: Expr,
  hints: Correspondence[] = [],
): { after: Expr; provenance: Correspondence[] } {
  const previous = walk(before);
  const reserved = new Set(
    walk(proposed)
      .map((node) => node.id)
      .filter((id) => previous.some((node) => node.id === id)),
  );
  const used = new Set(reserved);
  const written = new Map(previous.map((node) => [node.id, format(node)]));
  const provenance: Correspondence[] = [];

  function remap(expression: Expr): Expr {
    const direct = previous.find((node) => node.id === expression.id);
    const hinted = previous.find(
      (node) => node.id === hints.find((hint) => hint.to === expression.id)?.from,
    );
    const matches = previous.filter((node) => identityKey(node) === identityKey(expression));
    const text = format(expression);
    const same = matches.find((node) => !used.has(node.id) && written.get(node.id) === text);
    const match = direct ?? hinted ?? same ?? matches.find((node) => !used.has(node.id)) ?? matches[0];
    let id = expression.id;

    if (match) {
      if (direct || !used.has(match.id)) id = match.id;
      used.add(match.id);
      provenance.push({ from: match.id, to: id });
    }

    if (expression.kind !== 'operation') return { ...expression, id };

    return operation(id, expression.op, ...expression.args.map(remap));
  }

  const after = remap(proposed);
  const output = walk(after);

  for (const node of previous) {
    if (used.has(node.id) || node.kind === 'operation') continue;
    const merged = output.find((candidate) => identityKey(candidate) === identityKey(node));
    if (merged) provenance.push({ from: node.id, to: merged.id });
  }

  return { after, provenance };
}

export function rewrite(
  before: Expr,
  proposed: Expr,
  label: string,
  verdict = verify(before, proposed),
): Transformation {
  const { after, provenance } = retainIdentities(before, proposed);
  return { label, before, after, verdict, provenance };
}

export function invert(transform: Transformation): Transformation {
  return {
    ...transform,
    before: transform.after,
    after: transform.before,
    provenance: transform.provenance.map(({ from, to }) => ({ from: to, to: from })),
  };
}

export const operations = [
  'Simplify',
  'Expand',
  'Factor',
  'Substitute',
  'Cancel',
  'Reduce fraction',
  'Distribute',
  'Balance equation',
  'Combine like terms',
  'Evaluate',
] as const;
export type Operation = (typeof operations)[number];

interface DistributionTerm {
  sign: 1 | -1;
  factors: Expr[];
}

function distribute(expression: Expr, allocate: () => string): Expr {
  function product(left: DistributionTerm[], right: DistributionTerm[]): DistributionTerm[] {
    if (left.length * right.length > 128)
      throw new Error('Distribution would generate more than 128 terms.');
    return left.flatMap((a) =>
      right.map((b) => ({
        sign: a.sign === b.sign ? 1 : -1,
        factors: [...a.factors, ...b.factors],
      })),
    );
  }

  function terms(expression: Expr): DistributionTerm[] {
    const term = ungroup(expression);
    if (term.kind !== 'operation') return [{ sign: 1, factors: [term] }];
    const [left, right] = term.args;

    if (!right && term.op !== 'neg') return [{ sign: 1, factors: [term] }];
    if (term.op === '+' && right) return [...terms(left), ...terms(right)];
    if (term.op === '-' || term.op === 'neg') {
      const minus = terms(term.op === 'neg' ? left : binaryOperands(term)[1]).map((value) => ({
        ...value,
        sign: value.sign === 1 ? (-1 as const) : (1 as const),
      }));
      return term.op === 'neg' ? minus : [...terms(left), ...minus];
    }
    if (term.op === '*' || term.op === '·') return product(terms(left), terms(binaryOperands(term)[1]));
    if (term.op === '^' && right && exact(right)?.toString() === '2') {
      const base = terms(left);
      if (base.length > 1) return product(base, base);
    }

    return [{ sign: 1, factors: [term] }];
  }

  let result: Expr | undefined;
  for (const { sign, factors } of terms(expression)) {
    const [first, second] = factors;
    const term =
      factors.length === 2 &&
      first?.kind === 'symbol' &&
      second?.kind === 'symbol' &&
      first.value === second.value
        ? operation(allocate(), '^', copyTree(first, allocate), rationalTree(new Rational(2n), allocate))
        : operationChain(
            factors.map((factor) => copyTree(factor, allocate)),
            '·',
            allocate,
          );
    if (result) {
      result = operation(allocate(), sign < 0 ? '-' : '+', result, term);
    } else {
      result = sign < 0 ? operation(allocate(), 'neg', term) : term;
    }
  }
  if (!result) throw new Error('No terms are available to distribute.');
  return result;
}

function transformSide(expression: Expr, action: Operation, allocate: () => string): Expr {
  const node = ungroup(expression);

  if (action === 'Distribute') return distribute(node, allocate);

  if (action === 'Expand' || action === 'Combine like terms') {
    return expandedPolynomial(node, allocate);
  }

  if (action === 'Evaluate' || action === 'Reduce fraction') {
    const value = exact(node);
    if (!value) throw new Error('Provide an expression with an exact numeric value.');
    return rationalTree(value, allocate);
  }

  if (action === 'Factor') {
    const variables = [
      ...new Set(walk(node).flatMap((item) => (item.kind === 'symbol' ? [item.value] : []))),
    ];
    const [variable] = variables;
    if (!variable || variables.length !== 1)
      throw new Error('Factoring currently supports one-variable polynomials.');

    const [c, b, a] = coefficients(node, variable);
    if (!a.n) throw new Error('Select a quadratic polynomial to factor.');
    const roots = rationalQuadraticRoots(a, b, c);
    if (!roots) throw new Error('This quadratic has no rational linear factors.');

    const factors = roots.map((value) => {
      const symbol: Expr = { kind: 'symbol', value: variable, id: allocate() };
      if (!value.n) return symbol;
      const magnitude = rationalTree(value.n < 0n ? value.negate() : value, allocate);
      const factor = operation(allocate(), value.n < 0n ? '+' : '-', symbol, magnitude);
      return operation(allocate(), 'group', factor);
    });
    if (a.n !== a.d) factors.unshift(operation(allocate(), 'group', rationalTree(a, allocate)));
    return operationChain(factors, '·', allocate);
  }

  if (action === 'Cancel') {
    if (node.kind !== 'operation' || node.op !== '/')
      throw new Error('Select a fraction with a shared factor.');
    const factors = (term: Expr) => {
      const value = ungroup(term);
      return value.kind === 'operation' && product(value) ? value.args.slice() : [value];
    };
    const numerator = factors(node.args[0]);
    const denominator = factors(binaryOperands(node)[1]);
    const match = numerator.findIndex((term) =>
      denominator.some((other) => sameExpression(term, other)),
    );
    if (match === -1) throw new Error('No matching factor was found.');
    const [factor] = numerator.splice(match, 1);
    if (!factor) throw new Error('No matching factor was found.');
    denominator.splice(
      denominator.findIndex((other) => sameExpression(factor, other)),
      1,
    );
    const top = operationChain(numerator, '·', allocate);
    if (!denominator.length) return top;
    const bottom = operationChain(denominator, '·', allocate);
    return operation(
      allocate(),
      '/',
      operation(allocate(), 'group', top),
      operation(allocate(), 'group', bottom),
    );
  }

  const value = exact(node);
  return value ? rationalTree(value, allocate) : expandedPolynomial(node, allocate);
}

export function applyOperation(
  before: Expr,
  action: Operation,
  argument = '',
  selected?: string,
): Transformation {
  const node = ungroup(before);
  const target = selected ? (walk(before).find((item) => item.id === selected) ?? node) : node;
  const allocate = freshIdentities(before, before.id + '/operation');

  if (action === 'Substitute') {
    const substitution = ungroup(parse(argument));
    if (
      substitution.kind !== 'operation' ||
      substitution.op !== '=' ||
      substitution.args[0].kind !== 'symbol'
    ) {
      throw new Error('Enter a substitution such as x=2.');
    }

    const [symbol, value] = binaryOperands(substitution);
    if (symbol.kind !== 'symbol') throw new Error('Substitution requires a symbol.');

    const proposed = substituteSymbols(before, new Map([[symbol.value, value]]));
    if (format(before) === format(proposed))
      throw new Error('The substitution does not change the expression.');
    let verdict: Verdict = { status: 'valid', reason: `Substitution under the assumption ${argument}.` };
    try {
      for (const child of walk(proposed)) exact(child);
    } catch (error) {
      if (error instanceof RangeError) verdict = { status: 'invalid', reason: error.message };
    }

    return rewrite(before, proposed, action, verdict);
  }

  if (action === 'Balance equation') {
    if (node.kind !== 'operation' || node.op !== '=') throw new Error('Select an equation to balance.');
    let result: Expr;
    if (argument.trim()) {
      const match = argument.trim().match(/^([+*/-])\s*(.+)$/);
      const sign = match?.[1];
      const operand = match?.[2];
      if (!sign || !operand) throw new Error('Enter an operation such as +2 or /3.');
      const amount = parse(operand);
      if (
        walk(amount).some(
          (part) => part.kind === 'operation' && (isRelation(part.op) || part.op === '∨'),
        )
      ) {
        throw new Error('Enter a quantity, such as 2 or x.');
      }
      const sides = node.args.map((side) =>
        operation(
          allocate(),
          sign,
          operation(allocate(), 'group', side),
          operation(allocate(), 'group', copyTree(amount, allocate)),
        ),
      );
      result = operation(allocate(), '=', ...sides);
    } else {
      const names = [
        ...new Set(walk(node).flatMap((item) => (item.kind === 'symbol' ? [item.value] : []))),
      ];
      const [variable] = names;
      if (!variable || names.length !== 1) throw new Error('Enter an operation to apply to both sides.');
      const [, b, a] = coefficients(node, variable);
      if (a.n || !b.n) throw new Error('Enter an operation to apply to both sides.');
      const solutions = solveEquation(node, variable);
      if (solutions.kind !== 'finite') throw new Error('Expected a unique linear solution.');
      const [value] = solutions.values;
      if (!value) throw new Error('Expected a unique linear solution.');
      result = operation(allocate(), '=', { kind: 'symbol', id: allocate(), value: variable }, value);
    }
    return rewrite(before, result, action);
  }

  const replacement =
    target.kind === 'operation' && target.op === '='
      ? operation(allocate(), '=', ...target.args.map((side) => transformSide(side, action, allocate)))
      : transformSide(target, action, allocate);
  return rewrite(before, replaceNodes(before, new Map([[target.id, replacement]])), action);
}
