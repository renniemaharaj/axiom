import { evaluateValue, type EvaluationScope } from './evaluation';
import { operation, parse, tryExact, ungroup, type Expr } from './expression';
import { Rational } from './rational';
import { rationalTree, sameExpression } from './structure';

function combineLikeTerms(expression: Expr, allocate: () => string): Expr {
  let constant = new Rational(0n);
  const terms: { factor: Expr; coefficient: Rational }[] = [];
  let combined = false;

  function collect(node: Expr, sign: Rational): void {
    const tree = ungroup(node);
    if (tree.kind === 'operation' && (tree.op === '+' || tree.op === '-') && tree.args.length === 2) {
      collect(tree.args[0], sign);
      collect(tree.args[1], tree.op === '-' ? sign.negate() : sign);
      return;
    }
    const exact = tryExact(tree);
    if (exact) {
      constant = constant.add(exact.multiply(sign));
      return;
    }
    let factor = tree;
    let coefficient = sign;
    if (tree.kind === 'operation' && ['*', '·'].includes(tree.op) && tree.args.length === 2) {
      const value = tryExact(tree.args[0]);
      if (value) {
        coefficient = coefficient.multiply(value);
        factor = tree.args[1];
      }
    }
    const previous = terms.find((term) => sameExpression(term.factor, factor));
    if (previous) {
      previous.coefficient = previous.coefficient.add(coefficient);
      combined = true;
    } else terms.push({ factor, coefficient });
  }

  collect(expression, new Rational(1n));
  if (!combined) return expression;
  let result: Expr | undefined = constant.n ? rationalTree(constant, allocate) : undefined;
  for (const { factor, coefficient } of terms) {
    if (!coefficient.n) continue;
    const negative = coefficient.n < 0n;
    const magnitude = negative ? coefficient.negate() : coefficient;
    const term =
      magnitude.n === magnitude.d
        ? factor
        : operation(allocate(), '·', rationalTree(magnitude, allocate), factor);
    result = result
      ? operation(allocate(), negative ? '-' : '+', result, term)
      : negative
        ? operation(allocate(), 'neg', term)
        : term;
  }
  return result ?? parse('0', allocate());
}

export function exactMagnitude(expression: Expr): boolean {
  if (expression.kind === 'number') return true;
  if (expression.kind === 'symbol') return expression.value === 'π';
  return (
    ['group', '+', '-', 'neg', '*', '·', '/', '^', 'sqrt'].includes(expression.op) &&
    expression.args.every(exactMagnitude)
  );
}

export function simplifiedMagnitude(
  expression: Expr,
  allocate: () => string,
  scope?: EvaluationScope,
): Expr {
  if (expression.kind !== 'operation') return expression;
  const result = evaluateValue(expression, scope);
  if (result.state === 'resolved' && (!result.unit || result.unit === '1')) {
    if (result.exact) return rationalTree(result.exact, allocate);
    if (result.symbolicExact) return parse(result.symbolicExact, allocate());
  }

  const operands = expression.args.map((arg) => simplifiedMagnitude(arg, allocate, scope));
  if (expression.op === 'group' && operands[0]) return ungroup(operands[0]);
  const [numerator, denominator] = operands;
  if (expression.op === '^' && numerator && denominator && tryExact(denominator)?.toString() === '2') {
    const [coefficient, factor] =
      numerator.kind === 'operation' && ['*', '·'].includes(numerator.op)
        ? numerator.args
        : [parse('1', allocate()), numerator];
    const outside = coefficient && tryExact(coefficient);
    const radicand =
      factor?.kind === 'operation' && factor.op === 'sqrt' ? tryExact(factor.args[0]) : undefined;
    if (outside && radicand) return rationalTree(outside.power(2n).multiply(radicand), allocate);
  }
  if (expression.op === '/' && numerator && denominator && result.state === 'resolved') {
    if (sameExpression(numerator, denominator)) return parse('1', allocate());
    if (numerator.kind === 'operation' && ['*', '·'].includes(numerator.op)) {
      const [coefficient, factor] = numerator.args;
      if (factor && sameExpression(factor, denominator)) return coefficient;
      if (factor && sameExpression(coefficient, denominator)) return factor;
    }
  }
  if (
    numerator &&
    denominator &&
    ['·', '*', '/'].includes(expression.op) &&
    result.state === 'resolved'
  ) {
    const exact = tryExact(denominator);
    const [coefficient, factor] =
      numerator.kind === 'operation' && ['*', '·'].includes(numerator.op)
        ? numerator.args
        : [undefined, numerator];
    const prior = coefficient ? tryExact(coefficient) : new Rational(1n);
    if (exact && prior && factor?.kind === 'operation' && factor.op === 'sqrt') {
      const combined = expression.op === '/' ? prior.divide(exact) : prior.multiply(exact);
      if (combined.n === combined.d) return factor;
      return operation(allocate(), '·', rationalTree(combined, allocate), factor);
    }
    if (expression.op !== '/' && tryExact(numerator) && !exact) {
      return simplifiedMagnitude(operation(allocate(), '·', denominator, numerator), allocate, scope);
    }
  }
  if (expression.op === 'sqrt' && operands[0]) {
    const square = evaluateValue(operands[0], scope);
    if (square.state === 'resolved' && square.exact && square.exact.n > 0n) {
      let radicand = square.exact.n * square.exact.d;
      let factor = 1n;
      for (let divisor = 2n; divisor <= 1000n && divisor * divisor <= radicand; divisor++) {
        while (radicand % (divisor * divisor) === 0n) {
          factor *= divisor;
          radicand /= divisor * divisor;
        }
      }
      if (factor !== 1n || square.exact.d !== 1n) {
        const outside = rationalTree(new Rational(factor, square.exact.d), allocate);
        const radical = operation(allocate(), 'sqrt', rationalTree(new Rational(radicand), allocate));
        return factor === square.exact.d ? radical : operation(allocate(), '·', outside, radical);
      }
    }
  }
  const simplified = operation(expression.id, expression.op, ...operands);
  return (expression.op === '+' || expression.op === '-') &&
    result.state === 'resolved' &&
    (!result.unit || result.unit === '1')
    ? combineLikeTerms(simplified, allocate)
    : simplified;
}
