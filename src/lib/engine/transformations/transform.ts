import { exact, format, parse, ungroup, walk, type Expr } from '../mathematics/expression';
import { coefficients, multiply, polynomialKey, symbolic } from '../mathematics/polynomial';
import { one, Rational } from '../mathematics/rational';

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
    return { status: 'invalid', reason: 'An equation and an expression describe different mathematical objects.' };
  }

  try {
    const a = symbolic(before);
    const b = symbolic(after);
    const aGuards = [...a.guards].sort().join('|');
    const bGuards = [...b.guards].sort().join('|');

    const left = multiply(a.numerator, b.denominator);
    const right = multiply(b.numerator, a.denominator);
    const proportional = equation(before);

    if (polynomialKey(left, proportional) !== polynomialKey(right, proportional)) {
      return {
        status: proportional ? 'unverified' : 'invalid',
        reason: proportional ? 'The equation equivalence could not be proved.' : 'The expressions are not equivalent.',
      };
    }

    if (aGuards !== bGuards) {
      const missing = [...a.guards].some(guard => !b.guards.has(guard));
      const added = [...b.guards].some(guard => !a.guards.has(guard));
      return {
        status: missing && added ? 'unverified' : 'invalid',
        reason: 'The denominator or power restrictions changed. Preserve the original domain explicitly.',
      };
    }

    return { status: 'valid', reason: a.guards.size ? 'Equivalent on the same restricted domain.' : 'Verified by exact symbolic arithmetic.' };
  } catch (error) {
    if (error instanceof RangeError) return { status: 'invalid', reason: error.message };
    if (format(before) === format(after)) return { status: 'valid', reason: 'The expression is unchanged.' };
    return { status: 'unverified', reason: error instanceof Error ? error.message : 'Unable to prove equivalence.' };
  }
}

function identityKey(expression: Expr): string {
  if (expression.kind === 'operation') {
    const op = expression.op === '·' ? '*' : expression.op;
    return `op:${op}`;
  }

  return `${expression.kind}:${expression.value}`;
}

export function retainIdentities(before: Expr, proposed: Expr, hints: Correspondence[] = []): { after: Expr; provenance: Correspondence[] } {
  const previous = walk(before);
  const reserved = new Set(walk(proposed).map(node => node.id).filter(id => previous.some(node => node.id === id)));
  const used = new Set(reserved);
  const written = new Map(previous.map(node => [node.id, format(node)]));
  const provenance: Correspondence[] = [];

  function remap(expression: Expr): Expr {
    const direct = previous.find(node => node.id === expression.id);
    const hinted = previous.find(node => node.id === hints.find(hint => hint.to === expression.id)?.from);
    const matches = previous.filter(node => identityKey(node) === identityKey(expression));
    const text = format(expression);
    const same = matches.find(node => !used.has(node.id) && written.get(node.id) === text);
    const match = direct ?? hinted ?? same ?? matches.find(node => !used.has(node.id)) ?? matches[0];
    let id = expression.id;

    if (match) {
      if (direct || !used.has(match.id)) id = match.id;
      used.add(match.id);
      provenance.push({ from: match.id, to: id });
    }

    if (expression.kind !== 'operation') return { ...expression, id };

    return { ...expression, id, args: expression.args.map(remap) };
  }

  const after = remap(proposed);
  const output = walk(after);

  for (const node of previous) {
    if (used.has(node.id) || node.kind === 'operation') continue;
    const merged = output.find(candidate => identityKey(candidate) === identityKey(node));
    if (merged) provenance.push({ from: node.id, to: merged.id });
  }

  return { after, provenance };
}

export function rewrite(before: Expr, proposed: Expr, label: string, verdict = verify(before, proposed)): Transformation {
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
  'Simplify', 'Expand', 'Factor', 'Substitute', 'Cancel', 'Reduce fraction',
  'Distribute', 'Balance equation', 'Combine like terms', 'Evaluate',
] as const;
export type Operation = typeof operations[number];

function expanded(expression: Expr): string {
  const { numerator, denominator } = symbolic(expression);
  const divisor = denominator.get('');
  if (denominator.size !== 1 || !divisor) throw new Error('Expansion requires a polynomial');

  const terms = [...numerator].sort(([a], [b]) => b.split(' ').filter(Boolean).length - a.split(' ').filter(Boolean).length || a.localeCompare(b));

  return terms.map(([key, value], index) => {
    const coefficient = value.divide(divisor);
    const magnitude = coefficient.n < 0n ? coefficient.negate() : coefficient;
    const powers = new Map<string, number>();

    for (const variable of key.split(' ').filter(Boolean)) {
      powers.set(variable, (powers.get(variable) ?? 0) + 1);
    }

    const variables = [...powers].map(([variable, power]) => power === 1 ? variable : `${variable}^${power}`).join('·');
    const amount = variables && magnitude.toString() === '1' ? '' : magnitude.toString();
    const product = amount.includes('/') && variables ? `(${amount})·` : amount && variables ? `${amount}·` : amount;
    const sign = coefficient.n < 0n ? '-' : index ? '+' : '';
    return sign + product + variables;
  }).join('') || '0';
}

interface DistributionTerm {
  sign: 1 | -1;
  factors: Expr[];
}

function distribute(expression: Expr): string {
  function product(left: DistributionTerm[], right: DistributionTerm[]): DistributionTerm[] {
    if (left.length * right.length > 128) throw new Error('Distribution would generate more than 128 terms.');
    return left.flatMap(a => right.map(b => ({
      sign: a.sign === b.sign ? 1 : -1,
      factors: [...a.factors, ...b.factors],
    })));
  }

  function terms(expression: Expr): DistributionTerm[] {
    const term = ungroup(expression);
    if (term.kind !== 'operation') return [{ sign: 1, factors: [term] }];
    const [left, right] = term.args;

    if (term.op === '+') return [...terms(left), ...terms(right)];
    if (term.op === '-' || term.op === 'neg') {
      const minus = terms(term.op === 'neg' ? left : right).map(value => ({
        ...value, sign: value.sign === 1 ? -1 as const : 1 as const,
      }));
      return term.op === 'neg' ? minus : [...terms(left), ...minus];
    }
    if (term.op === '*' || term.op === '·') return product(terms(left), terms(right));
    if (term.op === '^' && exact(right)?.toString() === '2') {
      const base = terms(left);
      if (base.length > 1) return product(base, base);
    }

    return [{ sign: 1, factors: [term] }];
  }

  return terms(expression).map(({ sign, factors }, index) => {
    const atoms = factors.map(factor => format(factor, 5));
    const text = atoms.length === 2 && /^[\p{L}](?:_[\p{L}\d]+)?$/u.test(atoms[0]) && atoms[0] === atoms[1]
      ? `${atoms[0]}^2` : atoms.join('·');
    const prefix = sign < 0 ? '-' : index ? '+' : '';
    return prefix + text;
  }).join('');
}

function transformSide(expression: Expr, operation: Operation): string {
  const node = ungroup(expression);

  if (operation === 'Distribute') return distribute(node);

  if (operation === 'Expand' || operation === 'Combine like terms') {
    return expanded(node);
  }

  if (operation === 'Evaluate' || operation === 'Reduce fraction') {
    const value = exact(node);
    if (!value) throw new Error('Provide an expression with an exact numeric value.');
    return value.toString();
  }

  if (operation === 'Factor') {
    const variables = [...new Set(walk(node).flatMap(item => item.kind === 'symbol' ? [item.value] : []))];
    if (variables.length !== 1) throw new Error('Factoring currently supports one-variable polynomials.');

    const [variable] = variables;
    const [c, b, a] = coefficients(node, variable);
    if (!a.n) throw new Error('Select a quadratic polynomial to factor.');
    const four = new Rational(4n);
    const two = new Rational(2n);
    const discriminant = b.multiply(b).subtract(four.multiply(a).multiply(c));
    const root = discriminant.n >= 0n ? discriminant.root() : undefined;
    if (!root) throw new Error('This quadratic has no rational linear factors.');

    const roots = [b.negate().add(root).divide(two.multiply(a)), b.negate().subtract(root).divide(two.multiply(a))];
    const factors = roots.map(value => {
      if (!value.n) return variable;
      const sign = value.n < 0n ? '+' : '-';
      return `(${variable}${sign}${value.n < 0n ? value.negate() : value})`;
    });

    return [a.toString() === '1' ? '' : `(${a})`, ...factors].filter(Boolean).join('·');
  }

  if (node.kind === 'operation' && node.op === '/' && operation === 'Cancel') {
    const factors = (term: Expr) => {
      const value = ungroup(term);
      return value.kind === 'operation' && ['*', '·'].includes(value.op) ? value.args : [value];
    };
    const numerator = [...factors(node.args[0])];
    const denominator = [...factors(node.args[1])];
    const match = numerator.findIndex(term => denominator.some(other => format(term) === format(other)));
    if (match === -1) throw new Error('No matching factor was found.');
    const factor = numerator.splice(match, 1)[0];
    denominator.splice(denominator.findIndex(other => format(factor) === format(other)), 1);
    const top = numerator.map(value => format(value, 5)).join('·') || '1';
    const bottom = denominator.map(value => format(value, 5)).join('·');
    return bottom ? `(${top})/(${bottom})` : top;
  }

  if (operation === 'Cancel') throw new Error('Select a fraction with a shared factor.');
  const value = exact(node);
  if (value) return value.toString();
  return expanded(node);
}

export function applyOperation(before: Expr, operation: Operation, argument = '', selected?: string): Transformation {
  const node = ungroup(before);
  const target = selected ? walk(before).find(item => item.id === selected) ?? node : node;
  let source: string;

  if (operation === 'Substitute') {
    const substitution = ungroup(parse(argument));
    if (substitution.kind !== 'operation' || substitution.op !== '=' || substitution.args[0].kind !== 'symbol') {
      throw new Error('Enter a substitution such as x=2.');
    }

    const [symbol, value] = substitution.args;

    function replace(expression: Expr): Expr {
      if (expression.kind === 'symbol' && symbol.kind === 'symbol' && expression.value === symbol.value) {
        return parse(format(value));
      }
      if (expression.kind === 'operation') return { ...expression, args: expression.args.map(replace) };
      return expression;
    }

    const proposed = replace(before);
    if (format(before) === format(proposed)) throw new Error('The substitution does not change the expression.');
    let verdict: Verdict = { status: 'valid', reason: `Substitution under the assumption ${argument}.` };
    try {
      for (const child of walk(proposed)) exact(child);
    } catch (error) {
      if (error instanceof RangeError) verdict = { status: 'invalid', reason: error.message };
    }

    return rewrite(before, proposed, operation, verdict);
  }

  if (operation === 'Balance equation') {
    if (node.kind !== 'operation' || node.op !== '=') throw new Error('Select an equation to balance.');
    const [left, right] = node.args;
    if (argument.trim()) {
      const match = argument.trim().match(/^([+*/-])\s*(.+)$/);
      if (!match) throw new Error('Enter an operation such as +2 or /3.');
      const [, sign, operand] = match;
      source = `(${format(left)})${sign}(${operand})=(${format(right)})${sign}(${operand})`;
    } else {
      const names = [...new Set(walk(node).flatMap(item => item.kind === 'symbol' ? [item.value] : []))];
      if (names.length !== 1) throw new Error('Enter an operation to apply to both sides.');
      const [variable] = names;
      const [c, b, a] = coefficients(node, variable);
      if (a.n || !b.n) throw new Error('Enter an operation to apply to both sides.');
      source = `${variable}=${c.negate().divide(b)}`;
    }

    return rewrite(before, parse(source), operation);
  }

  if (target.kind === 'operation' && target.op === '=') {
    source = target.args.map(side => transformSide(side, operation)).join('=');
  } else {
    source = transformSide(target, operation);
  }

  const replacement = parse(source);
  function replaceTarget(expression: Expr): Expr {
    if (expression.id === target.id) return replacement;
    if (expression.kind === 'operation') return { ...expression, args: expression.args.map(replaceTarget) };
    return expression;
  }

  return rewrite(before, replaceTarget(before), operation);
}
