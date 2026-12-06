import { binaryOperands, decimalScale, exact, ungroup, walk, type Expr } from './expression';
import { operation, operationChain, rationalTree } from './structure';
import { one, Rational, zero } from './rational';

export type Polynomial = Map<string, Rational>;
export const constant = (value: Rational): Polynomial =>
  value.n ? new Map([['', value]]) : new Map<string, Rational>();

export function add(a: Polynomial, b: Polynomial, scale = one): Polynomial {
  const result = new Map(a);

  for (const [key, value] of b) {
    const next = (result.get(key) ?? zero).add(value.multiply(scale));
    if (next.n) result.set(key, next);
    else result.delete(key);
  }

  return result;
}

export function multiply(a: Polynomial, b: Polynomial): Polynomial {
  if (a.size * b.size > 4096) throw new Error('Polynomial expansion exceeds the studio limit');
  const result = new Map<string, Rational>();

  for (const [left, coefficient] of a) {
    for (const [right, other] of b) {
      const key = [left, right].filter(Boolean).join(' ').split(' ').sort().join(' ');
      const value = (result.get(key) ?? zero).add(coefficient.multiply(other));
      if (value.n) result.set(key, value);
      else result.delete(key);
    }
  }

  return result;
}

export function polynomialKey(polynomial: Polynomial, proportional = false): string {
  const entries = [...polynomial].sort(([a], [b]) => a.localeCompare(b));
  const scale = proportional ? (entries[0]?.[1] ?? one) : one;
  return entries.map(([key, value]) => `${key}:${value.divide(scale)}`).join(';');
}

export interface Symbolic {
  numerator: Polynomial;
  denominator: Polynomial;
  guards: Set<string>;
}

function nonzeroGuards(expression: Expr): string[] {
  const node = ungroup(expression);

  if (node.kind === 'operation') {
    if (['*', '·'].includes(node.op)) return node.args.flatMap(nonzeroGuards);
    if (['^', 'neg', '%'].includes(node.op)) return nonzeroGuards(node.args[0]);
    if (['/', ':'].includes(node.op)) return nonzeroGuards(node.args[0]);
  }

  const { numerator } = symbolic(node);
  if (!numerator.size) throw new RangeError('Division or exponent is undefined on the entire domain');
  if (numerator.size === 1) {
    const [key] = numerator.keys();
    return key ? [...new Set(key.split(' '))].map((variable) => `${variable}:1`) : [];
  }

  return [polynomialKey(numerator, true)];
}

export function symbolic(expression: Expr): Symbolic {
  const fixed = exact(expression);
  if (fixed)
    return { numerator: constant(fixed), denominator: constant(one), guards: new Set<string>() };

  const node = ungroup(expression);
  if (node.kind === 'symbol') {
    return {
      numerator: new Map([[node.value, one]]),
      denominator: constant(one),
      guards: new Set<string>(),
    };
  }
  if (node.kind !== 'operation') throw new Error('Unsupported symbolic expression');

  if (node.op === '<<' || node.op === '>>') {
    const left = node.op === '<<';
    const operands = binaryOperands(node);
    const count = exact(operands[left ? 1 : 0]);
    if (!count) throw new Error('A symbolic shift requires an exact number of places.');
    const scale = constant(decimalScale(count));
    const working = symbolic(operands[left ? 0 : 1]);
    return left
      ? { ...working, denominator: multiply(working.denominator, scale) }
      : { ...working, numerator: multiply(working.numerator, scale) };
  }

  const left = symbolic(node.args[0]);
  const right = node.args[1] ? symbolic(node.args[1]) : left;
  const guards = new Set([...left.guards, ...right.guards]);
  let numerator: Polynomial;
  let denominator: Polynomial;

  switch (node.op) {
    case '+':
    case '-':
    case 'mixed':
    case '=':
      numerator = add(
        multiply(left.numerator, right.denominator),
        multiply(right.numerator, left.denominator),
        node.op === '-' || node.op === '=' ? one.negate() : one,
      );
      denominator = multiply(left.denominator, right.denominator);
      break;
    case '*':
    case '·':
      numerator = multiply(left.numerator, right.numerator);
      denominator = multiply(left.denominator, right.denominator);
      break;
    case '/':
    case ':':
      numerator = multiply(left.numerator, right.denominator);
      denominator = multiply(left.denominator, right.numerator);
      nonzeroGuards(binaryOperands(node)[1]).forEach((value) => guards.add(value));
      break;
    case 'neg':
      numerator = add(new Map<string, Rational>(), left.numerator, one.negate());
      denominator = left.denominator;
      break;
    case '%':
      numerator = left.numerator;
      denominator = multiply(left.denominator, constant(new Rational(100n)));
      break;
    case '^': {
      const power = exact(binaryOperands(node)[1]);
      if (!power || power.d !== 1n || power.n < -16n || power.n > 16n) {
        throw new Error('Symbolic powers require an integer exponent from −16 to 16');
      }

      if (power.n <= 0n) nonzeroGuards(node.args[0]).forEach((value) => guards.add(value));
      const base = power.n < 0n ? left.denominator : left.numerator;
      const divisor = power.n < 0n ? left.numerator : left.denominator;
      const exponent = power.n < 0n ? -power.n : power.n;
      numerator = constant(one);
      denominator = constant(one);

      for (let index = 0n; index < exponent; index++) {
        numerator = multiply(numerator, base);
        denominator = multiply(denominator, divisor);
      }
      break;
    }
    default:
      throw new Error(`Symbolic verification is unavailable for ${node.op}`);
  }

  return { numerator, denominator, guards };
}

export function coefficients(expression: Expr, variable: string): [Rational, Rational, Rational] {
  const { numerator, denominator, guards } = symbolic(expression);
  const divisor = denominator.get('');
  if (guards.size || denominator.size !== 1 || !divisor)
    throw new Error('Expected a polynomial without domain restrictions');

  const keys = ['', variable, `${variable} ${variable}`] as const;
  if ([...numerator.keys()].some((key) => !keys.includes(key))) {
    throw new Error(`Expected a polynomial of degree at most two in ${variable}`);
  }

  const coefficient = (key: string): Rational => (numerator.get(key) ?? zero).divide(divisor);
  return [coefficient(keys[0]), coefficient(keys[1]), coefficient(keys[2])];
}

export function compareSymbolic(
  first: Symbolic,
  second: Symbolic,
  proportional = false,
): { sameValue: boolean; missingGuards: boolean; addedGuards: boolean } {
  const left = multiply(first.numerator, second.denominator);
  const right = multiply(second.numerator, first.denominator);
  return {
    sameValue: polynomialKey(left, proportional) === polynomialKey(right, proportional),
    missingGuards: [...first.guards].some((guard) => !second.guards.has(guard)),
    addedGuards: [...second.guards].some((guard) => !first.guards.has(guard)),
  };
}

export function monomialTree(
  key: string,
  value: Rational,
  allocate: () => string,
  original?: Expr,
): Expr {
  if (!key || !value.n) return rationalTree(value, allocate, original?.id);
  const originalSymbols = original ? walk(original).filter((node) => node.kind === 'symbol') : [];
  const variables = key.split(' ');
  const factors = [...new Set(variables)].map((name): Expr => {
    const variable = originalSymbols.find((node) => node.value === name) ?? {
      kind: 'symbol' as const,
      id: allocate(),
      value: name,
    };
    const count = variables.filter((part) => part === name).length;
    if (count === 1) return variable;
    return operation(allocate(), '^', variable, rationalTree(new Rational(BigInt(count)), allocate));
  });
  if (value.n === -value.d) return operation(allocate(), 'neg', operationChain(factors, '·', allocate));
  if (value.n !== value.d) factors.unshift(rationalTree(value, allocate));
  return operationChain(factors, '·', allocate);
}

export function expandedPolynomial(expression: Expr, allocate: () => string): Expr {
  const { numerator, denominator } = symbolic(expression);
  const divisor = denominator.get('');
  if (denominator.size !== 1 || !divisor) throw new Error('Expansion requires a polynomial');

  const degree = (key: string) => (key ? key.split(' ').length : 0);
  const terms = [...numerator].sort(([a], [b]) => degree(b) - degree(a) || a.localeCompare(b));
  let result: Expr | undefined;
  for (const [key, coefficient] of terms) {
    const value = coefficient.divide(divisor);
    if (!result) {
      result = monomialTree(key, value, allocate);
      continue;
    }
    const negative = value.n < 0n;
    const term = monomialTree(key, negative ? value.negate() : value, allocate);
    result = operation(allocate(), negative ? '-' : '+', result, term);
  }
  return result ?? rationalTree(zero, allocate);
}
